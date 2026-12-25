import { describe, it, expect } from 'vitest';
import {
  createInitialMatchState,
  applyDelivery,
  restartMatchCycle,
  calculateRunRate,
} from '../src/simulator/cricketEngine.js';
import { createSeededRng } from '../src/utils/rng.js';

describe('Cricket Simulation Engine (M2)', () => {
  it('dot ball increases legal deliveries and maintains accurate run rate', () => {
    const initial = createInitialMatchState('demo');
    const { nextState, ballEvent } = applyDelivery(initial, {
      forcedOutcome: { batterRuns: 0, extras: 0, extrasType: 'none', isLegal: true, isWicket: false },
    });

    expect(ballEvent.isLegal).toBe(true);
    expect(ballEvent.seq).toBe(1);
    expect(nextState.currentScore.legalBalls).toBe(1);
    expect(nextState.currentScore.overs).toBe('0.1');
    expect(nextState.currentScore.runRate).toBe(0);
    expect(nextState.currentScore.runs).toBe(0);
  });

  it('wide increases runs but NOT legal deliveries', () => {
    const initial = createInitialMatchState('demo');
    const { nextState, ballEvent } = applyDelivery(initial, {
      forcedOutcome: { batterRuns: 0, extras: 1, extrasType: 'wide', isLegal: false, isWicket: false },
    });

    expect(ballEvent.isLegal).toBe(false);
    expect(ballEvent.extrasType).toBe('wide');
    expect(nextState.currentScore.runs).toBe(1);
    expect(nextState.currentScore.legalBalls).toBe(0);
    expect(nextState.currentScore.overs).toBe('0.0');
    // Prediction window for over 1 must lock immediately on an illegal delivery too!
    expect(nextState.predictionWindow.lockedOvers.some((l) => l.innings === 1 && l.over === 1)).toBe(true);
  });

  it('no-ball increases runs without incrementing legal deliveries', () => {
    const initial = createInitialMatchState('demo');
    const { nextState, ballEvent } = applyDelivery(initial, {
      forcedOutcome: { batterRuns: 4, extras: 1, extrasType: 'noball', isLegal: false, isWicket: false },
    });

    expect(ballEvent.totalRuns).toBe(5);
    expect(ballEvent.isLegal).toBe(false);
    expect(nextState.currentScore.runs).toBe(5);
    expect(nextState.currentScore.legalBalls).toBe(0);
  });

  it('six legal balls complete an over and rotate strike & bowler', () => {
    let state = createInitialMatchState('demo');
    const openingBowler = state.currentScore.currentBowler;
    const openingStriker = state.currentScore.striker;

    for (let i = 0; i < 6; i++) {
      const res = applyDelivery(state, {
        forcedOutcome: { batterRuns: 0, extras: 0, extrasType: 'none', isLegal: true, isWicket: false },
      });
      state = res.nextState;
      if (i === 5) {
        expect(res.ballEvent.overCompleted).toBe(true);
        expect(res.settledOver?.over).toBe(1);
        expect(res.settledOver?.actualRuns).toBe(0);
      }
    }

    expect(state.currentScore.overs).toBe('1.0');
    expect(state.currentScore.legalBalls).toBe(6);
    expect(state.currentScore.currentBowler).not.toBe(openingBowler);
    expect(state.currentScore.striker).not.toBe(openingStriker);
  });

  it('strike rotates on odd runs', () => {
    const initial = createInitialMatchState('demo');
    const striker = initial.currentScore.striker;
    const nonStriker = initial.currentScore.nonStriker;

    const { nextState } = applyDelivery(initial, {
      forcedOutcome: { batterRuns: 1, extras: 0, extrasType: 'none', isLegal: true, isWicket: false },
    });
    expect(nextState.currentScore.striker).toBe(nonStriker);
    expect(nextState.currentScore.nonStriker).toBe(striker);
  });

  it('calculates run rate using legalBalls/6, NOT decimal overs', () => {
    // 10 runs in 3 legal balls (0.3 overs) = 20.00 RR (not 10/0.3 = 33.33)
    expect(calculateRunRate(10, 3)).toBe(20);
    // 12 runs in 9 legal balls (1.3 overs) = 8.00 RR (not 12/1.3 = 9.23)
    expect(calculateRunRate(12, 9)).toBe(8);
  });

  it('wicket replaces batter and increments wickets', () => {
    const initial = createInitialMatchState('demo');
    const outBatter = initial.currentScore.striker;
    const { nextState } = applyDelivery(initial, {
      forcedOutcome: { batterRuns: 0, extras: 0, extrasType: 'none', isLegal: true, isWicket: true, dismissalType: 'bowled' },
    });

    expect(nextState.currentScore.wickets).toBe(1);
    expect(nextState.currentScore.striker).not.toBe(outBatter);
    const batterObj = nextState.inningsScorecards[0].batters.find((b) => b.name === outBatter);
    expect(batterObj.isOut).toBe(true);
  });

  it('full seeded match finishes innings, completes chase, and restarts cycle without resetting seq', () => {
    let state = createInitialMatchState('demo', { maxOvers: 2, cycle: 1, lastSeq: 0 });
    const rng = createSeededRng(42);
    let safety = 0;

    while (state.status !== 'completed' && safety < 200) {
      const res = applyDelivery(state, { rng });
      state = res.nextState;
      safety += 1;
    }

    expect(state.status).toBe('completed');
    expect(state.result.length).toBeGreaterThan(5);
    const finalSeq = state.lastSeq;
    expect(finalSeq).toBeGreaterThan(0);

    const restarted = restartMatchCycle(state);
    expect(restarted.cycle).toBe(2);
    expect(restarted.lastSeq).toBe(finalSeq);
    expect(restarted.currentScore.runs).toBe(0);
    expect(restarted.currentScore.wickets).toBe(0);
    expect(restarted.currentInnings).toBe(1);
  });

  it('chase ends immediately when target is reached', () => {
    let state = createInitialMatchState('demo', { maxOvers: 2 });
    // End innings 1 quickly with 1 four + 10 wickets
    for (let i = 0; i < 11; i++) {
      state = applyDelivery(state, {
        forcedOutcome: {
          batterRuns: i === 0 ? 4 : 0,
          extras: 0,
          extrasType: 'none',
          isLegal: true,
          isWicket: i > 0,
          dismissalType: 'caught',
        },
      }).nextState;
    }
    expect(state.status).toBe('innings_break');
    expect(state.target).toBe(5);

    // Chase 5 with a single six!
    const chaseRes = applyDelivery(state, {
      forcedOutcome: { batterRuns: 6, extras: 0, extrasType: 'none', isLegal: true, isWicket: false },
    });
    expect(chaseRes.nextState.status).toBe('completed');
    expect(chaseRes.nextState.winner).toBe('Australia');
    expect(chaseRes.matchCompleted).toBe(true);
  });
});
