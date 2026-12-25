import { describe, it, expect, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import {
  createLiveScoresService,
  filterAndHighlightMatches,
  normalizeMatch,
} from '../src/services/liveScoresService.js';
import { createLiveScoresRouter } from '../src/routes/liveScoresRoutes.js';

const MOCK_CRICKET_DATA = {
  status: 'success',
  info: { hitsToday: 12, hitsLimit: 100 },
  data: [
    {
      id: 'match-ind-1',
      name: 'India vs Australia, 3rd T20I',
      status: 'India need 24 runs in 18 balls',
      teams: ['India', 'Australia'],
      score: [
        { inning: 'Australia Inning 1', r: 182, w: 6, o: 20 },
        { inning: 'India Inning 1', r: 159, w: 3, o: 17 },
      ],
      venue: 'Ignored extra field',
    },
    {
      id: 'match-eng-2',
      name: 'England vs South Africa, 2nd ODI',
      status: 'Live',
      teams: ['England', 'South Africa'],
      score: [{ inning: 'England Inning 1', r: 210, w: 4, o: 35 }],
    },
  ],
};

function mockOkResponse(body) {
  return {
    ok: true,
    status: 200,
    json: async () => body,
  };
}

describe('CricketData.org Live Scores Service & Routes', () => {
  it('normalizes matches to exact schema and highlights India matches', () => {
    const clean = normalizeMatch(MOCK_CRICKET_DATA.data[0]);
    expect(clean).toEqual({
      id: 'match-ind-1',
      name: 'India vs Australia, 3rd T20I',
      status: 'India need 24 runs in 18 balls',
      teams: ['India', 'Australia'],
      score: [
        { inning: 'Australia Inning 1', r: 182, w: 6, o: 20 },
        { inning: 'India Inning 1', r: 159, w: 3, o: 17 },
      ],
    });

    const filtered = filterAndHighlightMatches(MOCK_CRICKET_DATA.data);
    expect(filtered.highlightedTeam).toBe('India');
    expect(filtered.matches).toHaveLength(1);
    expect(filtered.matches[0].id).toBe('match-ind-1');
  });

  it('falls back to all live matches when no India match is active', () => {
    const filtered = filterAndHighlightMatches([MOCK_CRICKET_DATA.data[1]]);
    expect(filtered.highlightedTeam).toBeNull();
    expect(filtered.matches).toHaveLength(1);
    expect(filtered.matches[0].id).toBe('match-eng-2');
  });

  it('reuses in-memory cache across repeated and concurrent requests (1 upstream hit)', async () => {
    let now = 1_000_000;
    const fetchFn = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 20));
      return mockOkResponse(MOCK_CRICKET_DATA);
    });

    const service = createLiveScoresService({
      apiKey: 'test-key-123',
      cacheTtlMs: 15 * 60 * 1000,
      manualRefreshCooldownMs: 60 * 1000,
      fetchFn,
      nowFn: () => now,
    });

    // Simultaneous requests (like 5 open tabs) share ONE upstream API call
    const [r1, r2, r3] = await Promise.all([
      service.getLiveScores(),
      service.getLiveScores(),
      service.getLiveScores(),
    ]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(r1.matches).toHaveLength(1);
    expect(r2.matches[0].id).toBe('match-ind-1');
    expect(r3.stale).toBe(false);

    // Subsequent request within TTL reuses cache
    now += 5 * 60 * 1000;
    const cached = await service.getLiveScores();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(cached.cacheHit).toBe(true);
    expect(cached.stale).toBe(false);

    // After TTL expires, refreshes cleanly
    now += 11 * 60 * 1000;
    await service.getLiveScores();
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('guards manual refresh with cooldown to protect free quota', async () => {
    let now = 100_000;
    const fetchFn = vi.fn(async () => mockOkResponse(MOCK_CRICKET_DATA));
    const service = createLiveScoresService({
      apiKey: 'test-key-123',
      cacheTtlMs: 15 * 60 * 1000,
      manualRefreshCooldownMs: 60 * 1000,
      fetchFn,
      nowFn: () => now,
    });

    await service.getLiveScores();
    expect(fetchFn).toHaveBeenCalledTimes(1);

    // First manual refresh allowed
    const m1 = await service.getLiveScores({ refresh: true });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(m1.refreshThrottled).toBeUndefined();

    // Immediate second manual refresh throttled (no extra upstream hit)
    now += 10_000;
    const m2 = await service.getLiveScores({ refresh: true });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(m2.refreshThrottled).toBe(true);
    expect(m2.retryAfterSec).toBeGreaterThan(0);
  });

  it('serves stale cached payload with timestamp when upstream fails or hits daily limit', async () => {
    let now = 500_000;
    let shouldFail = false;
    const fetchFn = vi.fn(async () => {
      if (shouldFail) {
        return mockOkResponse({
          status: 'failure',
          reason: 'Hits limit exceeded',
        });
      }
      return mockOkResponse(MOCK_CRICKET_DATA);
    });

    const service = createLiveScoresService({
      apiKey: 'test-key-123',
      cacheTtlMs: 60_000,
      fetchFn,
      nowFn: () => now,
    });

    const first = await service.getLiveScores();
    expect(first.stale).toBe(false);
    expect(first.cachedAt).toBeTruthy();
    const originalCachedAt = first.cachedAt;

    // Expire cache & simulate daily quota failure
    now += 120_000;
    shouldFail = true;

    const fallback = await service.getLiveScores();
    expect(fallback.stale).toBe(true);
    expect(fallback.cachedAt).toBe(originalCachedAt);
    expect(fallback.matches).toHaveLength(1);
    expect(fallback.matches[0].id).toBe('match-ind-1');
    expect(fallback.error).toContain('Hits limit exceeded');
  });

  it('GET /api/live-scores and GET /api/live-scores/stream work cleanly via Express', async () => {
    const fetchFn = vi.fn(async () => mockOkResponse(MOCK_CRICKET_DATA));
    const service = createLiveScoresService({
      apiKey: 'test-key-123',
      cacheTtlMs: 15 * 60 * 1000,
      fetchFn,
    });

    const app = express();
    app.use('/api/live-scores', createLiveScoresRouter(service));

    const res = await request(app).get('/api/live-scores');
    expect(res.status).toBe(200);
    expect(res.body.matches).toHaveLength(1);
    expect(res.body.highlightedTeam).toBe('India');
    expect(res.body.stale).toBe(false);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    // Ensure secret API key is never leaked in API response
    expect(JSON.stringify(res.body)).not.toContain('test-key-123');
    // Verify SSE endpoint returns text/event-stream with cached payload
    const sse = await request(app)
      .get('/api/live-scores/stream')
      .buffer(true)
      .parse((response, cb) => {
        let data = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
          data += chunk;
          if (data.includes('event: scores') && data.includes('\n\n')) {
            response.destroy();
            cb(null, data);
          }
        });
      });

    expect(sse.headers['content-type']).toContain('text/event-stream');
    expect(sse.body).toContain('event: scores');
    expect(sse.body).toContain('match-ind-1');
    expect(fetchFn).toHaveBeenCalledTimes(1); // SSE reused cache!
  });
});
