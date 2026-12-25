import { WebSocketServer, WebSocket } from 'ws';
import { URL } from 'url';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { eventBus } from '../services/eventBus.js';
import { logger, recordError } from '../config/logger.js';
import { incWsMetric } from '../utils/metrics.js';

const MAX_BUFFER_SIZE = 500;
const MAX_BUFFERED_BYTES = 2 * 1024 * 1024; // 2 MB backpressure limit
const HEARTBEAT_INTERVAL_MS = 25_000;
const REPLAY_BATCH_LIMIT = 2000;

function formatBallWsMessage(ball) {
  return {
    type: 'ball',
    matchId: ball.matchId,
    seq: ball.seq,
    cycle: ball.cycle,
    innings: ball.innings,
    over: ball.over,
    ball: ball.ball,
    batter: ball.batter,
    bowler: ball.bowler,
    batterRuns: ball.batterRuns,
    extras: ball.extras,
    extrasType: ball.extrasType,
    totalRuns: ball.totalRuns,
    isLegal: ball.isLegal,
    isWicket: ball.isWicket,
    dismissalType: ball.dismissalType,
    isBoundary: ball.isBoundary,
    overCompleted: ball.overCompleted,
    inningsCompleted: ball.inningsCompleted,
    matchCompleted: ball.matchCompleted,
    label: ball.label,
    score: ball.scoreSnapshot,
    commentary: ball.commentary || '',
    commentaryStatus: ball.commentaryStatus || 'pending',
    commentaryProvider: ball.commentaryProvider || '',
    generatedAt: ball.generatedAt instanceof Date ? ball.generatedAt.toISOString() : ball.generatedAt,
  };
}

export class MatchWebSocketServer {
  constructor() {
    this.wss = null;
    this.rooms = new Map(); // matchId -> Set<ClientState>
    this.heartbeatTimer = null;
    this.eventHandler = null;
    this.getCurrentWatermark = null;
  }

  attach(httpServer, options = {}) {
    if (this.wss) return this.wss;
    this.getCurrentWatermark = options.getCurrentWatermark || null;

    this.wss = new WebSocketServer({
      server: httpServer,
      path: '/ws',
      maxPayload: 64 * 1024,
    });

    this.wss.on('connection', (ws, req) => {
      this.handleConnection(ws, req).catch((err) => {
        recordError('ws.connection', err);
        try {
          ws.close(1011, 'Internal server error');
        } catch {
          // ignore
        }
      });
    });

    this.eventHandler = (matchId, payload) => {
      this.broadcast(matchId, payload);
    };
    eventBus.on('event', this.eventHandler);

    this.heartbeatTimer = setInterval(() => {
      this.runHeartbeat();
    }, HEARTBEAT_INTERVAL_MS);
    this.heartbeatTimer.unref?.();

    logger.info('Native WebSocket server attached on /ws');
    return this.wss;
  }

  parseParams(req) {
    try {
      const url = new URL(req.url || '/ws', 'http://localhost');
      const matchId = (url.searchParams.get('matchId') || '').trim();
      const sinceRaw = url.searchParams.get('since');

      if (!matchId || !/^[a-zA-Z0-9_-]{1,64}$/.test(matchId)) {
        return { error: 'Invalid or missing matchId query parameter' };
      }

      let since = 0;
      if (sinceRaw !== null && sinceRaw !== '') {
        if (!/^\d+$/.test(sinceRaw)) {
          return { error: 'Invalid since parameter; must be a non-negative integer' };
        }
        since = Number.parseInt(sinceRaw, 10);
      }

      return { matchId, since };
    } catch {
      return { error: 'Malformed WebSocket URL' };
    }
  }

  async handleConnection(ws, req) {
    const { matchId, since, error } = this.parseParams(req);
    if (error) {
      this.safeSend(ws, { type: 'error', message: error });
      ws.close(1008, error);
      return;
    }

    const client = {
      ws,
      matchId,
      mode: 'buffering', // 'buffering' -> 'live'
      isAlive: true,
      lastSentSeq: since,
      buffer: [],
      bufferOverflowed: false,
      connectedAt: Date.now(),
    };

    // 1. Register connection in buffering mode BEFORE capturing watermark
    if (!this.rooms.has(matchId)) {
      this.rooms.set(matchId, new Set());
    }
    this.rooms.get(matchId).add(client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (data) => {
      this.handleClientMessage(client, data);
    });

    ws.on('close', () => {
      this.removeClient(client);
    });

    ws.on('error', () => {
      this.removeClient(client);
    });

    // 2. Race-condition-safe replay from MongoDB up to captured watermark
    await this.runReplay(client, since);
  }

  async runReplay(client, initialSince) {
    const { matchId, ws } = client;
    let cursor = initialSince;

    try {
      // Loop handles buffer overflow by re-querying MongoDB until caught up cleanly
      for (let attempt = 0; attempt < 5; attempt++) {
        if (ws.readyState !== WebSocket.OPEN) return;

        client.bufferOverflowed = false;
        const matchDoc = await Match.findOne({ matchId }).select('lastSeq').lean();
        const watermark = matchDoc?.lastSeq ?? 0;

        if (watermark > cursor) {
          this.safeSend(ws, {
            type: 'replay_start',
            matchId,
            since: cursor,
            watermark,
          });

          // 3. Query persisted balls after cursor through watermark in ascending seq order
          const missedBalls = await Ball.find({
            matchId,
            seq: { $gt: cursor, $lte: watermark },
          })
            .sort({ seq: 1 })
            .limit(REPLAY_BATCH_LIMIT)
            .lean();

          // 4. Send missed balls strictly in ascending order
          for (const ball of missedBalls) {
            if (ws.readyState !== WebSocket.OPEN) return;
            if (ball.seq <= client.lastSentSeq) continue;
            const sent = this.safeSend(ws, {
              ...formatBallWsMessage(ball),
              replayed: true,
            });
            if (!sent) {
              this.closeSlowClient(client);
              return;
            }
            client.lastSentSeq = ball.seq;
            cursor = ball.seq;
          }

          if (missedBalls.length > 0) {
            incWsMetric('replaysServed');
          }

          // If there were more balls than batch limit, loop again to catch up to watermark
          if (missedBalls.length === REPLAY_BATCH_LIMIT && cursor < watermark) {
            continue;
          }

          this.safeSend(ws, {
            type: 'replay_complete',
            matchId,
            lastSeq: client.lastSentSeq,
          });
        }

        // If buffer overflowed while querying, discard buffer and re-run DB replay from cursor
        if (client.bufferOverflowed) {
          incWsMetric('bufferOverflows');
          client.buffer = [];
          continue;
        }

        // 5 & 6. Flush buffered live events in ascending order with deduplication
        const buffered = client.buffer;
        client.buffer = [];

        const bufferedBalls = buffered
          .filter((e) => e.type === 'ball')
          .sort((a, b) => a.seq - b.seq);
        const bufferedOthers = buffered.filter((e) => e.type !== 'ball');

        for (const ballEvt of bufferedBalls) {
          if (ws.readyState !== WebSocket.OPEN) return;
          if (ballEvt.seq <= client.lastSentSeq) continue; // Deduplicate!
          const sent = this.safeSend(ws, ballEvt);
          if (!sent) {
            this.closeSlowClient(client);
            return;
          }
          client.lastSentSeq = ballEvt.seq;
        }

        for (const otherEvt of bufferedOthers) {
          if (ws.readyState !== WebSocket.OPEN) return;
          this.safeSend(ws, otherEvt);
        }

        // 7. Switch connection to live mode!
        client.mode = 'live';
        this.safeSend(ws, {
          type: 'connected',
          matchId,
          lastSeq: client.lastSentSeq,
          watermark,
          mode: 'live',
        });
        return;
      }

      // If still overflowing after retries, ask client to reconnect
      ws.close(1013, 'Catch-up exceeded retry limit; please reconnect');
    } catch (err) {
      recordError('ws.replay', err, { matchId, since: initialSince });
      client.mode = 'live';
      this.safeSend(ws, { type: 'error', message: 'Replay failed; switching to live' });
    }
  }

  handleClientMessage(client, rawData) {
    try {
      const msg = JSON.parse(rawData.toString());
      if (msg?.type === 'ping') {
        client.isAlive = true;
        this.safeSend(client.ws, { type: 'pong', ts: Date.now() });
      }
    } catch {
      // Ignore malformed client frames
    }
  }

  broadcast(matchId, payload) {
    const room = this.rooms.get(matchId);
    if (!room || room.size === 0) return;

    const event =
      payload.type === 'ball' && payload.scoreSnapshot
        ? formatBallWsMessage(payload)
        : payload;

    const serialized = JSON.stringify(event);
    incWsMetric('totalBroadcasts');

    for (const client of room) {
      if (client.ws.readyState !== WebSocket.OPEN) {
        this.removeClient(client);
        continue;
      }

      if (client.mode === 'buffering') {
        if (client.buffer.length >= MAX_BUFFER_SIZE) {
          client.bufferOverflowed = true;
          client.buffer = [];
        } else {
          client.buffer.push(event);
        }
        continue;
      }

      // Live mode: enforce monotonic ball delivery and deduplication
      if (event.type === 'ball') {
        if (event.seq <= client.lastSentSeq) continue;
        client.lastSentSeq = event.seq;
      }

      if (client.ws.bufferedAmount > MAX_BUFFERED_BYTES) {
        this.closeSlowClient(client);
        continue;
      }

      try {
        client.ws.send(serialized);
      } catch {
        this.removeClient(client);
      }
    }
  }

  safeSend(ws, payload) {
    if (ws.readyState !== WebSocket.OPEN) return false;
    if (ws.bufferedAmount > MAX_BUFFERED_BYTES) return false;
    try {
      ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  closeSlowClient(client) {
    logger.warn({ matchId: client.matchId }, 'Closing slow WebSocket client due to backpressure');
    this.removeClient(client);
    try {
      client.ws.close(1008, 'Slow consumer - please reconnect to replay');
    } catch {
      client.ws.terminate();
    }
  }

  removeClient(client) {
    const room = this.rooms.get(client.matchId);
    if (!room) return;
    room.delete(client);
    if (room.size === 0) {
      this.rooms.delete(client.matchId);
    }
  }

  runHeartbeat() {
    for (const room of this.rooms.values()) {
      for (const client of room) {
        if (!client.isAlive) {
          this.removeClient(client);
          try {
            client.ws.terminate();
          } catch {
            // ignore
          }
          continue;
        }
        client.isAlive = false;
        try {
          client.ws.ping();
        } catch {
          this.removeClient(client);
        }
      }
    }
  }

  getClientCount(matchId = null) {
    if (matchId) return this.rooms.get(matchId)?.size ?? 0;
    let total = 0;
    for (const room of this.rooms.values()) total += room.size;
    return total;
  }

  getStats() {
    const byMatch = {};
    for (const [mId, set] of this.rooms.entries()) {
      byMatch[mId] = set.size;
    }
    return {
      totalClients: this.getClientCount(),
      rooms: byMatch,
    };
  }

  async close() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.eventHandler) {
      eventBus.off('event', this.eventHandler);
      this.eventHandler = null;
    }
    if (this.wss) {
      for (const room of this.rooms.values()) {
        for (const client of room) {
          try {
            client.ws.close(1001, 'Server shutting down');
          } catch {
            // ignore
          }
        }
      }
      this.rooms.clear();
      await new Promise((resolve) => this.wss.close(() => resolve()));
      this.wss = null;
    }
  }
}

export const wsServer = new MatchWebSocketServer();
export { formatBallWsMessage };
