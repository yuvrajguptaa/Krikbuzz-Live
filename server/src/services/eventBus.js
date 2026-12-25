import { EventEmitter } from 'events';
import { getRedisClients } from '../config/redis.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const CHANNEL_PREFIX = 'krikbuzz:events:';

class MatchEventBus extends EventEmitter {
  constructor() {
    super();
    this.setMaxListeners(100);
    this.subscribed = false;
  }

  async attachRedis() {
    const { enabled, subClient } = getRedisClients();
    if (!enabled || !subClient || this.subscribed) return;

    await subClient.psubscribe(`${CHANNEL_PREFIX}*`);
    subClient.on('pmessage', (_pattern, channel, rawMessage) => {
      try {
        const parsed = JSON.parse(rawMessage);
        // Ignore messages published by this same instance (already emitted locally)
        if (parsed.__origin === env.INSTANCE_ID) return;
        const matchId = channel.slice(CHANNEL_PREFIX.length);
        this.emit('event', matchId, parsed.payload);
      } catch (err) {
        logger.warn({ err: err.message }, 'Failed to parse Redis pub/sub message');
      }
    });
    this.subscribed = true;
    logger.info('EventBus subscribed to Redis pub/sub channels');
  }

  publish(matchId, payload) {
    // Always deliver immediately to local WebSocket subscribers
    this.emit('event', matchId, payload);

    // Optionally replicate to other instances via Redis pub/sub (not durable storage)
    const { enabled, pubClient } = getRedisClients();
    if (enabled && pubClient) {
      const envelope = JSON.stringify({
        __origin: env.INSTANCE_ID,
        payload,
      });
      pubClient
        .publish(`${CHANNEL_PREFIX}${matchId}`, envelope)
        .catch((err) => logger.warn({ err: err.message, matchId }, 'Redis publish failed'));
    }
  }
}

export const eventBus = new MatchEventBus();
