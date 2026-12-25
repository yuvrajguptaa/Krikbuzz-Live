import { Ball } from '../models/Ball.js';
import { generateBallCommentary } from '../services/commentaryService.js';
import { eventBus } from '../services/eventBus.js';
import { env } from '../config/env.js';
import { logger, recordError } from '../config/logger.js';
import { recordCommentaryOutcome } from '../utils/metrics.js';

const MAX_RETRIES = 3;
const RECOVERY_POLL_MS = 10_000;

class CommentaryWorker {
  constructor() {
    this.queue = [];
    this.activeCount = 0;
    this.maxConcurrency = env.AI_MAX_CONCURRENCY;
    this.running = false;
    this.recoveryTimer = null;
    this.processingIds = new Set();
  }

  start() {
    if (this.running) return;
    this.running = true;

    // Recover any pending/processing commentary jobs left over after server restart
    this.recoverPendingJobs().catch((err) => recordError('commentary.recover', err));

    this.recoveryTimer = setInterval(() => {
      if (this.running) {
        this.recoverPendingJobs().catch((err) => recordError('commentary.recover', err));
      }
    }, RECOVERY_POLL_MS);
    this.recoveryTimer.unref?.();

    logger.info({ maxConcurrency: this.maxConcurrency }, 'Commentary worker started');
  }

  stop() {
    this.running = false;
    if (this.recoveryTimer) {
      clearInterval(this.recoveryTimer);
      this.recoveryTimer = null;
    }
    this.queue = [];
  }

  enqueue(ballDoc) {
    const id = String(ballDoc._id || `${ballDoc.matchId}:${ballDoc.seq}`);
    if (this.processingIds.has(id)) return;
    this.processingIds.add(id);
    this.queue.push({ matchId: ballDoc.matchId, seq: ballDoc.seq, id, attempts: 0 });
    recordCommentaryOutcome('queued');
    this.drain();
  }

  async recoverPendingJobs() {
    // Only recover jobs older than 1s or stuck in processing for > 30s
    const stuckCutoff = new Date(Date.now() - 30_000);
    const pending = await Ball.find({
      $or: [
        { commentaryStatus: 'pending' },
        { commentaryStatus: 'processing', commentaryUpdatedAt: { $lt: stuckCutoff } },
      ],
    })
      .sort({ seq: 1 })
      .limit(20)
      .select('matchId seq _id')
      .lean();

    for (const item of pending) {
      this.enqueue(item);
    }
  }

  drain() {
    while (this.running && this.activeCount < this.maxConcurrency && this.queue.length > 0) {
      const job = this.queue.shift();
      this.activeCount += 1;
      this.processJob(job)
        .catch((err) => recordError('commentary.job', err, { matchId: job.matchId, seq: job.seq }))
        .finally(() => {
          this.activeCount -= 1;
          this.processingIds.delete(job.id);
          if (this.queue.length > 0) {
            this.drain();
          }
        });
    }
  }

  async processJob(job) {
    const start = Date.now();

    // Atomically claim the job in DB so multiple workers won't double-process
    const ball = await Ball.findOneAndUpdate(
      {
        matchId: job.matchId,
        seq: job.seq,
        commentaryStatus: { $in: ['pending', 'processing'] },
      },
      {
        $set: {
          commentaryStatus: 'processing',
          commentaryUpdatedAt: new Date(),
        },
        $inc: { commentaryAttempts: 1 },
      },
      { new: true }
    ).lean();

    if (!ball) return;

    try {
      const result = await generateBallCommentary(ball);
      const latencyMs = Date.now() - start;

      const updated = await Ball.findOneAndUpdate(
        { matchId: job.matchId, seq: job.seq },
        {
          $set: {
            commentary: result.commentary,
            commentaryStatus: result.status,
            commentaryProvider: result.provider,
            commentaryUpdatedAt: new Date(),
          },
        },
        { new: true }
      ).lean();

      recordCommentaryOutcome(result.status, latencyMs);

      if (updated) {
        eventBus.publish(job.matchId, {
          type: 'commentary',
          matchId: job.matchId,
          seq: job.seq,
          commentary: updated.commentary,
          commentaryStatus: updated.commentaryStatus,
          commentaryProvider: updated.commentaryProvider,
          updatedAt: updated.commentaryUpdatedAt.toISOString(),
        });
      }
    } catch (err) {
      if (job.attempts + 1 < MAX_RETRIES && this.running) {
        const delayMs = 1000 * Math.pow(2, job.attempts);
        setTimeout(() => {
          if (this.running) {
            this.processingIds.add(job.id);
            this.queue.push({ ...job, attempts: job.attempts + 1 });
            this.drain();
          }
        }, delayMs).unref?.();
      } else {
        await Ball.updateOne(
          { matchId: job.matchId, seq: job.seq },
          {
            $set: {
              commentaryStatus: 'failed',
              commentaryUpdatedAt: new Date(),
            },
          }
        );
        recordCommentaryOutcome('failed', Date.now() - start);
      }
      throw err;
    }
  }

  async getQueueStats() {
    const [pending, processing, ai, fallback, failed] = await Promise.all([
      Ball.countDocuments({ commentaryStatus: 'pending' }),
      Ball.countDocuments({ commentaryStatus: 'processing' }),
      Ball.countDocuments({ commentaryStatus: 'ai' }),
      Ball.countDocuments({ commentaryStatus: 'fallback' }),
      Ball.countDocuments({ commentaryStatus: 'failed' }),
    ]);

    return {
      inMemoryQueue: this.queue.length,
      activeWorkers: this.activeCount,
      maxConcurrency: this.maxConcurrency,
      dbCounts: { pending, processing, ai, fallback, failed },
    };
  }
}

export const commentaryWorker = new CommentaryWorker();
