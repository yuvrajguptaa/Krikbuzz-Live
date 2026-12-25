import Redis from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

let pubClient = null;
let subClient = null;
let redisEnabled = false;

export async function initRedis() {
  if (!env.REDIS_URL) {
    logger.info('REDIS_URL not configured; running in single-instance mode.');
    return { enabled: false, pubClient: null, subClient: null };
  }

  try {
    const opts = {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy: (times) => Math.min(times * 200, 3000),
    };

    pubClient = new Redis(env.REDIS_URL, opts);
    subClient = new Redis(env.REDIS_URL, opts);

    pubClient.on('error', (err) => logger.warn({ err: err.message }, 'Redis pub client error'));
    subClient.on('error', (err) => logger.warn({ err: err.message }, 'Redis sub client error'));

    await Promise.all([pubClient.connect(), subClient.connect()]);
    redisEnabled = true;
    logger.info('Redis pub/sub connected for multi-instance scaling');
    return { enabled: true, pubClient, subClient };
  } catch (err) {
    logger.warn({ err: err.message }, 'Redis connection failed; falling back to single-instance mode.');
    await closeRedis();
    return { enabled: false, pubClient: null, subClient: null };
  }
}

export function getRedisClients() {
  return { enabled: redisEnabled, pubClient, subClient };
}

export async function closeRedis() {
  redisEnabled = false;
  const tasks = [];
  if (pubClient) {
    tasks.push(pubClient.quit().catch(() => pubClient?.disconnect()));
    pubClient = null;
  }
  if (subClient) {
    tasks.push(subClient.quit().catch(() => subClient?.disconnect()));
    subClient = null;
  }
  await Promise.all(tasks);
}
