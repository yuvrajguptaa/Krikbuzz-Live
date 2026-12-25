import http from 'http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { initRedis, closeRedis } from './config/redis.js';
import { eventBus } from './services/eventBus.js';
import { wsServer } from './websocket/wsServer.js';
import { matchSimulator } from './simulator/matchSimulator.js';
import { commentaryWorker } from './workers/commentaryWorker.js';
import { logger, recordError } from './config/logger.js';

async function bootstrap() {
  await connectDatabase();

  // Optional Redis pub/sub for horizontal scaling (falls back cleanly to single-instance)
  await initRedis();
  await eventBus.attachRedis();

  const app = createApp();
  const server = http.createServer(app);

  // Attach native WebSocket server on /ws
  wsServer.attach(server);

  // Start async durable commentary worker (recovers pending jobs from DB)
  commentaryWorker.start();

  // Always ensure demo match exists; start simulator automatically if enabled
  await matchSimulator.ensureDemoMatch('demo');
  if (env.SIMULATOR_ENABLED) {
    await matchSimulator.start('demo');
  }

  server.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        nodeEnv: env.NODE_ENV,
        simulatorEnabled: env.SIMULATOR_ENABLED,
        ballIntervalMs: env.BALL_INTERVAL_MS,
        aiProvider: env.AI_PROVIDER,
      },
      `Krikbuzz Live server running on http://localhost:${env.PORT}`
    );
  });

  // Graceful shutdown
  const shutdown = async (signal) => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    matchSimulator.stop();
    commentaryWorker.stop();
    await wsServer.close();
    await new Promise((resolve) => server.close(resolve));
    await closeRedis();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (err) => recordError('unhandledRejection', err));
  process.on('uncaughtException', (err) => {
    recordError('uncaughtException', err);
    shutdown('uncaughtException');
  });
}

bootstrap().catch((err) => {
  recordError('bootstrap', err);
  process.exit(1);
});
