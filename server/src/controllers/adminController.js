import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { User } from '../models/User.js';
import { Prediction } from '../models/Prediction.js';
import { matchSimulator } from '../simulator/matchSimulator.js';
import { wsServer } from '../websocket/wsServer.js';
import { commentaryWorker } from '../workers/commentaryWorker.js';
import { getModerationStats } from '../services/chatService.js';
import { getAIStatus } from '../services/aiProvider.js';
import { getMetricsSnapshot } from '../utils/metrics.js';
import { getRecentErrors } from '../config/logger.js';
import { getRedisClients } from '../config/redis.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getAdminOverview = asyncHandler(async (_req, res) => {
  const [match, totalBalls, totalUsers, totalPredictions, commentaryQueue, moderationDb] =
    await Promise.all([
      Match.findOne({ matchId: 'demo' }).select('-simulatorLease').lean(),
      Ball.countDocuments({ matchId: 'demo' }),
      User.countDocuments({}),
      Prediction.countDocuments({}),
      commentaryWorker.getQueueStats(),
      getModerationStats('demo'),
    ]);

  const metrics = getMetricsSnapshot();
  const ws = wsServer.getStats();
  const redis = getRedisClients();

  res.status(200).json({
    simulator: matchSimulator.getStatus(),
    match: match
      ? {
          matchId: match.matchId,
          title: match.title,
          cycle: match.cycle,
          status: match.status,
          currentInnings: match.currentInnings,
          lastSeq: match.lastSeq,
          currentScore: match.currentScore,
          statusText: match.statusText,
          updatedAt: match.updatedAt,
        }
      : null,
    counts: {
      totalPersistedBalls: totalBalls,
      totalUsers,
      totalPredictions,
    },
    websocket: {
      ...ws,
      metrics: metrics.ws,
    },
    commentary: {
      ...commentaryQueue,
      metrics: metrics.commentary,
    },
    moderation: {
      dbCounts: moderationDb,
      metrics: metrics.moderation,
    },
    ai: getAIStatus(),
    redis: { enabled: redis.enabled },
    recentErrors: getRecentErrors(20),
    uptimeSeconds: Math.round(process.uptime()),
  });
});

export const controlSimulator = asyncHandler(async (req, res) => {
  const { action, intervalMs } = req.body ?? {};
  if (action === 'pause') {
    matchSimulator.setPaused(true);
  } else if (action === 'resume') {
    matchSimulator.setPaused(false);
  } else if (action === 'interval' && intervalMs) {
    matchSimulator.setIntervalMs(intervalMs);
  }
  res.status(200).json({ simulator: matchSimulator.getStatus() });
});
