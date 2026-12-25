import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { matchSimulator } from '../src/simulator/matchSimulator.js';
import { settleOverPredictions, getLeaderboard } from '../src/services/predictionService.js';
import { scorePredictionBucket } from '../src/simulator/cricketEngine.js';
import { setupTestDB, clearTestDB, teardownTestDB } from './setup.js';

describe('Predictions & Leaderboard (M4)', () => {
  const app = createApp();
  let fanToken;
  let fanId;

  beforeAll(async () => {
    await setupTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    await matchSimulator.ensureDemoMatch('demo');

    const res = await request(app).post('/api/auth/signup').send({
      name: 'Predictor Fan',
      email: 'predictor@example.com',
      password: 'SecurePassword123',
    });
    fanToken = res.body.token;
    fanId = res.body.user.id;
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('scoring logic awards 10 (exact), 3 (adjacent), 0 (non-adjacent)', () => {
    expect(scorePredictionBucket('6-10', 8).points).toBe(10);
    expect(scorePredictionBucket('6-10', 4).points).toBe(3);
    expect(scorePredictionBucket('6-10', 12).points).toBe(3);
    expect(scorePredictionBucket('0-5', 14).points).toBe(0);
    expect(scorePredictionBucket('11+', 2).points).toBe(0);
  });

  it('valid prediction succeeds and duplicate prediction is rejected (409)', async () => {
    const first = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(first.status).toBe(201);

    const dup = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(dup.status).toBe(409);
  });

  it('concurrent duplicate submissions allow only one to succeed', async () => {
    const [r1, r2, r3] = await Promise.all([
      request(app)
        .post('/api/matches/demo/predictions')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ innings: 1, over: 2, bucket: '0-5' }),
      request(app)
        .post('/api/matches/demo/predictions')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ innings: 1, over: 2, bucket: '6-10' }),
      request(app)
        .post('/api/matches/demo/predictions')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ innings: 1, over: 2, bucket: '11+' }),
    ]);

    const statuses = [r1.status, r2.status, r3.status].sort();
    expect(statuses).toEqual([201, 409, 409]);
  });

  it('rejects predictions for locked over (even after an illegal delivery)', async () => {
    await matchSimulator.tick('demo', {
      manual: true,
      skipLease: true,
      forcedOutcome: { batterRuns: 0, extras: 1, extrasType: 'wide', isLegal: false, isWicket: false },
    });

    const lockedRes = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(lockedRes.status).toBe(409);
  });

  it('settlement is idempotent and cannot award points twice', async () => {
    await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });

    const first = await settleOverPredictions({
      matchId: 'demo',
      cycle: 1,
      innings: 1,
      over: 1,
      actualRuns: 9,
    });
    expect(first.settledCount).toBe(1);

    const second = await settleOverPredictions({
      matchId: 'demo',
      cycle: 1,
      innings: 1,
      over: 1,
      actualRuns: 9,
    });
    expect(second.settledCount).toBe(0);

    const lb = await getLeaderboard('demo', fanId);
    expect(lb.leaderboard).toHaveLength(1);
    expect(lb.leaderboard[0].totalPoints).toBe(10);
    expect(lb.myRank?.rank).toBe(1);
  });
});
