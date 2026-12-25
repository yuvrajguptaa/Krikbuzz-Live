import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import http from 'http';
import WebSocket from 'ws';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { wsServer } from '../src/websocket/wsServer.js';
import { matchSimulator } from '../src/simulator/matchSimulator.js';
import { setupTestDB, clearTestDB, teardownTestDB } from './setup.js';

function openClient(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const messages = [];
    ws.on('message', (raw) => {
      messages.push(JSON.parse(raw.toString()));
    });
    ws.on('open', () => resolve({ ws, messages }));
    ws.on('error', reject);
  });
}

async function waitFor(predicate, timeoutMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error('waitFor timed out');
}

describe('Native WebSocket Broadcasting & Reconnect Replay (M3)', () => {
  const app = createApp();
  let server;
  let port;

  beforeAll(async () => {
    await setupTestDB();
    server = http.createServer(app);
    wsServer.attach(server);
    await new Promise((resolve) => server.listen(0, resolve));
    port = server.address().port;
  });

  beforeEach(async () => {
    await clearTestDB();
    await matchSimulator.ensureDemoMatch('demo');
  });

  afterAll(async () => {
    await wsServer.close();
    await new Promise((resolve) => server.close(resolve));
    await teardownTestDB();
  });

  it('multiple clients receive the same balls with strictly increasing seq', async () => {
    const c1 = await openClient(`ws://127.0.0.1:${port}/ws?matchId=demo&since=0`);
    const c2 = await openClient(`ws://127.0.0.1:${port}/ws?matchId=demo&since=0`);

    await waitFor(
      () =>
        c1.messages.some((m) => m.type === 'connected') &&
        c2.messages.some((m) => m.type === 'connected')
    );

    for (let i = 0; i < 3; i++) {
      await matchSimulator.tick('demo', { manual: true, skipLease: true });
    }

    await waitFor(
      () =>
        c1.messages.filter((m) => m.type === 'ball').length === 3 &&
        c2.messages.filter((m) => m.type === 'ball').length === 3
    );

    const s1 = c1.messages.filter((m) => m.type === 'ball').map((m) => m.seq);
    const s2 = c2.messages.filter((m) => m.type === 'ball').map((m) => m.seq);
    expect(s1).toEqual([1, 2, 3]);
    expect(s2).toEqual([1, 2, 3]);

    c1.ws.close();
    c2.ws.close();
  });

  it('disconnected client replays missed balls in ascending order before live events without duplicates', async () => {
    // Generate balls 1, 2, 3 while client is disconnected
    for (let i = 0; i < 3; i++) {
      await matchSimulator.tick('demo', { manual: true, skipLease: true });
    }

    const client = await openClient(`ws://127.0.0.1:${port}/ws?matchId=demo&since=1`);

    // Generate ball 4 concurrently during connection/replay
    const tickPromise = matchSimulator.tick('demo', { manual: true, skipLease: true });
    await tickPromise;

    await waitFor(
      () =>
        client.messages.some((m) => m.type === 'connected') &&
        client.messages.filter((m) => m.type === 'ball').length >= 3
    );

    const ballSeqs = client.messages.filter((m) => m.type === 'ball').map((m) => m.seq);
    expect(ballSeqs).toEqual([2, 3, 4]);

    // REST catch-up endpoint matches exact contract
    const restRes = await request(app).get('/api/matches/demo/balls?since=1');
    expect(restRes.status).toBe(200);
    expect(restRes.body.balls.map((b) => b.seq)).toEqual([2, 3, 4]);

    client.ws.close();
  });
});
