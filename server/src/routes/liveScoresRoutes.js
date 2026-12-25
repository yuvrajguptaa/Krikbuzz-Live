import { Router } from 'express';
import { liveScoresService } from '../services/liveScoresService.js';

const HEARTBEAT_MS = 25_000;

export function createLiveScoresRouter(service = liveScoresService) {
  const router = Router();

  // GET /api/live-scores (optional ?refresh=true guarded by cooldown)
  router.get('/', async (req, res, next) => {
    try {
      const refresh = String(req.query.refresh || '').toLowerCase() === 'true';
      const payload = await service.getLiveScores({ refresh });
      res.status(200).json(payload);
    } catch (err) {
      next(err);
    }
  });

  // GET /api/live-scores/stream (Server-Sent Events sharing single cache)
  router.get('/stream', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const unsubscribe = service.subscribeSSE(res);

    // Send initial cached payload immediately without forcing extra upstream requests
    const initial = await service.getLiveScores({ refresh: false });
    res.write(`event: scores\ndata: ${JSON.stringify(initial)}\n\n`);

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        unsubscribe();
      }
    }, HEARTBEAT_MS);
    heartbeat.unref?.();

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  return router;
}

export default createLiveScoresRouter();
