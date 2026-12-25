import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import {
  createInitialMatchState,
  applyDelivery,
  restartMatchCycle,
} from './cricketEngine.js';
import { settleOverPredictions } from '../services/predictionService.js';
import { generateAndBroadcastInningsSummary } from '../services/inningsSummaryService.js';
import { commentaryWorker } from '../workers/commentaryWorker.js';
import { eventBus } from '../services/eventBus.js';
import { formatBallWsMessage } from '../websocket/wsServer.js';
import { withTransaction } from '../config/database.js';
import { env } from '../config/env.js';
import { logger, recordError } from '../config/logger.js';

const LEASE_TTL_MS = 15_000;
const RESTART_DELAY_TICKS = 2;
const INNINGS_BREAK_TICKS = 2;

export class MatchSimulator {
  constructor() {
    this.timers = new Map(); // matchId -> interval handle
    this.runningTick = new Map(); // matchId -> boolean mutex
    this.pauseCounts = new Map(); // matchId -> remaining cooldown ticks (innings break / restart)
    this.isPaused = false;
    this.intervalMs = env.BALL_INTERVAL_MS;
    this.startedAt = null;
  }

  /**
   * Ensures the always-live demo match exists in MongoDB (recovering existing state on restart).
   */
  async ensureDemoMatch(matchId = 'demo') {
    const existing = await Match.findOne({ matchId }).lean();
    if (existing) {
      logger.info(
        { matchId, cycle: existing.cycle, lastSeq: existing.lastSeq, status: existing.status },
        'Recovered existing match state from MongoDB'
      );
      return existing;
    }

    const initial = createInitialMatchState(matchId, { maxOvers: 20, cycle: 1, lastSeq: 0 });
    try {
      const created = await Match.create(initial);
      logger.info({ matchId, cycle: 1 }, 'Initialized new always-live demo match');
      return created.toObject();
    } catch (err) {
      if (err?.code === 11000) {
        return Match.findOne({ matchId }).lean();
      }
      throw err;
    }
  }

  async acquireLease(matchId) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + LEASE_TTL_MS);

    const leased = await Match.findOneAndUpdate(
      {
        matchId,
        $or: [
          { 'simulatorLease.owner': null },
          { 'simulatorLease.owner': env.INSTANCE_ID },
          { 'simulatorLease.expiresAt': { $lt: now } },
          { simulatorLease: { $exists: false } },
        ],
      },
      {
        $set: {
          'simulatorLease.owner': env.INSTANCE_ID,
          'simulatorLease.expiresAt': expiresAt,
        },
      },
      { new: true }
    ).lean();

    return Boolean(leased);
  }

  async releaseLease(matchId) {
    await Match.updateOne(
      { matchId, 'simulatorLease.owner': env.INSTANCE_ID },
      { $set: { 'simulatorLease.owner': null, 'simulatorLease.expiresAt': null } }
    ).catch(() => {});
  }

  async start(matchId = 'demo') {
    await this.ensureDemoMatch(matchId);

    if (this.timers.has(matchId)) {
      return;
    }

    this.startedAt = new Date().toISOString();
    this.isPaused = false;

    const timer = setInterval(() => {
      if (this.isPaused) return;
      this.tick(matchId).catch((err) => recordError('simulator.tick', err, { matchId }));
    }, this.intervalMs);
    timer.unref?.();

    this.timers.set(matchId, timer);
    logger.info({ matchId, intervalMs: this.intervalMs }, 'Always-live match simulator started');

    // Fire an initial tick quickly so evaluators immediately see live activity
    setTimeout(() => {
      if (!this.isPaused && this.timers.has(matchId)) {
        this.tick(matchId).catch((err) => recordError('simulator.initialTick', err, { matchId }));
      }
    }, 500).unref?.();
  }

  stop(matchId = null) {
    if (matchId) {
      const timer = this.timers.get(matchId);
      if (timer) {
        clearInterval(timer);
        this.timers.delete(matchId);
        this.releaseLease(matchId);
      }
      return;
    }

    for (const [mId, timer] of this.timers.entries()) {
      clearInterval(timer);
      this.releaseLease(mId);
    }
    this.timers.clear();
  }

  setPaused(paused) {
    this.isPaused = Boolean(paused);
    logger.info({ isPaused: this.isPaused }, 'Simulator pause state updated');
    return this.getStatus();
  }

  setIntervalMs(ms, matchId = 'demo') {
    const safeMs = Math.max(500, Math.min(60000, Number(ms) || 3000));
    this.intervalMs = safeMs;
    if (this.timers.has(matchId)) {
      clearInterval(this.timers.get(matchId));
      const timer = setInterval(() => {
        if (this.isPaused) return;
        this.tick(matchId).catch((err) => recordError('simulator.tick', err, { matchId }));
      }, this.intervalMs);
      timer.unref?.();
      this.timers.set(matchId, timer);
    }
    return this.getStatus();
  }

  getStatus() {
    return {
      running: this.timers.size > 0,
      paused: this.isPaused,
      intervalMs: this.intervalMs,
      activeMatches: Array.from(this.timers.keys()),
      startedAt: this.startedAt,
      instanceId: env.INSTANCE_ID,
    };
  }

  /**
   * Serialized single delivery generation used by BOTH automatic simulator AND admin manual simulate.
   * Prevents overlapping ticks and duplicate sequence generation.
   */
  async tick(matchId = 'demo', options = {}) {
    // Wait/skip cleanly if another tick is currently in progress for this match
    if (this.runningTick.get(matchId)) {
      if (!options.manual) return null;
      // For manual admin requests, wait briefly for the running tick to finish
      for (let i = 0; i < 20 && this.runningTick.get(matchId); i++) {
        await new Promise((r) => setTimeout(r, 50));
      }
      if (this.runningTick.get(matchId)) return null;
    }

    this.runningTick.set(matchId, true);
    try {
      // Distributed lease prevents multiple simulator processes from generating balls for the same match
      if (!options.skipLease) {
        const hasLease = await this.acquireLease(matchId);
        if (!hasLease) {
          return null;
        }
      }

      const matchDoc = await Match.findOne({ matchId }).lean();
      if (!matchDoc) return null;

      // Handle brief innings break / match completion cooldowns on automatic ticks
      if (!options.manual) {
        if (matchDoc.status === 'innings_break') {
          const remaining = this.pauseCounts.get(matchId) ?? INNINGS_BREAK_TICKS;
          if (remaining > 0) {
            this.pauseCounts.set(matchId, remaining - 1);
            return null;
          }
          this.pauseCounts.delete(matchId);
        } else if (matchDoc.status === 'completed') {
          const remaining = this.pauseCounts.get(matchId) ?? RESTART_DELAY_TICKS;
          if (remaining > 0) {
            this.pauseCounts.set(matchId, remaining - 1);
            return null;
          }
          this.pauseCounts.delete(matchId);
        }
      }

      // If match is completed, auto-restart with incremented cycle (NEVER resetting lastSeq!)
      let workingState = matchDoc;
      let cycleRestarted = false;
      if (workingState.status === 'completed') {
        workingState = restartMatchCycle(workingState);
        cycleRestarted = true;
      }

      const {
        nextState,
        ballEvent,
        settledOver,
        overJustLocked,
        inningsCompleted,
        matchCompleted,
      } = applyDelivery(workingState, {
        rng: options.rng,
        forcedOutcome: options.forcedOutcome,
      });

      // Persist ball and match state atomically (transaction when replica set available,
      // strict optimistic seq check + unique index always)
      const persisted = await withTransaction(async (session) => {
        const saveOpts = session ? { session } : {};

        // Insert Ball FIRST so even on non-transaction topologies, match.lastSeq never
        // advances ahead of a committed Ball document (unique index protects seq).
        const [createdBall] = await Ball.create([ballEvent], saveOpts);

        const updatedMatch = await Match.findOneAndUpdate(
          { matchId, lastSeq: matchDoc.lastSeq },
          {
            $set: {
              currentInnings: nextState.currentInnings,
              cycle: nextState.cycle,
              currentScore: nextState.currentScore,
              inningsScorecards: nextState.inningsScorecards,
              lastSeq: nextState.lastSeq,
              currentOver: nextState.currentOver,
              predictionWindow: nextState.predictionWindow,
              status: nextState.status,
              statusText: nextState.statusText,
              result: nextState.result,
              winner: nextState.winner,
              target: nextState.target,
              ...(options.skipLease
                ? {}
                : {
                    simulatorLease: {
                      owner: env.INSTANCE_ID,
                      expiresAt: new Date(Date.now() + LEASE_TTL_MS),
                    },
                  }),
            },
          },
          { new: true, ...saveOpts }
        ).lean();

        if (!updatedMatch) {
          // Concurrent update won; clean up orphan ball when not in a transaction
          if (!session) {
            await Ball.deleteOne({ _id: createdBall._id }).catch(() => {});
          } else {
            throw new Error('CONCURRENT_SEQ_UPDATE');
          }
          return null;
        }

        return { updatedMatch, createdBall: createdBall.toObject() };
      });

      if (!persisted) return null;

      const { updatedMatch, createdBall } = persisted;

      // 1. Immediately broadcast committed ball event (AI NEVER blocks broadcast!)
      eventBus.publish(matchId, formatBallWsMessage(createdBall));

      // 2. Broadcast match state update (scorecard snapshot, status, cycle)
      eventBus.publish(matchId, {
        type: 'match_update',
        matchId,
        cycle: updatedMatch.cycle,
        currentInnings: updatedMatch.currentInnings,
        status: updatedMatch.status,
        statusText: updatedMatch.statusText,
        result: updatedMatch.result,
        winner: updatedMatch.winner,
        target: updatedMatch.target,
        lastSeq: updatedMatch.lastSeq,
        currentScore: updatedMatch.currentScore,
        inningsScorecards: updatedMatch.inningsScorecards,
        predictionWindow: updatedMatch.predictionWindow,
        cycleRestarted,
      });

      // 3. Broadcast prediction window update if over just locked
      if (overJustLocked || inningsCompleted || matchCompleted) {
        eventBus.publish(matchId, {
          type: 'prediction_window',
          matchId,
          predictionWindow: updatedMatch.predictionWindow,
          lockedOver: overJustLocked,
          cycle: updatedMatch.cycle,
        });
      }

      // 4. Queue non-blocking asynchronous AI commentary job
      commentaryWorker.enqueue(createdBall);

      // 5. Settle predictions asynchronously if an over (or final incomplete over) finished
      if (settledOver) {
        settleOverPredictions({
          matchId,
          cycle: settledOver.cycle,
          innings: settledOver.innings,
          over: settledOver.over,
          actualRuns: settledOver.actualRuns,
        }).catch((err) => recordError('predictions.settle', err, settledOver));
      }

      // 6. Trigger async innings summary on innings completion (G2)
      if (inningsCompleted) {
        if (updatedMatch.status === 'innings_break') {
          this.pauseCounts.set(matchId, INNINGS_BREAK_TICKS);
        } else if (updatedMatch.status === 'completed') {
          this.pauseCounts.set(matchId, RESTART_DELAY_TICKS);
        }
        generateAndBroadcastInningsSummary(updatedMatch, createdBall.innings).catch((err) =>
          recordError('innings.summary', err, { matchId, innings: createdBall.innings })
        );
      }

      return { match: updatedMatch, ball: createdBall };
    } finally {
      this.runningTick.set(matchId, false);
    }
  }
}

export const matchSimulator = new MatchSimulator();
