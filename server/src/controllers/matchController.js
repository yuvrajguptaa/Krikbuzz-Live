import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { InningsSummary } from '../models/InningsSummary.js';
import { matchSimulator } from '../simulator/matchSimulator.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';

export const listMatches = asyncHandler(async (_req, res) => {
  const matches = await Match.find({})
    .select('-simulatorLease')
    .sort({ updatedAt: -1 })
    .lean();
  res.status(200).json({ matches });
});

export const getMatch = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const match = await Match.findOne({ matchId: id }).select('-simulatorLease').lean();
  if (!match) {
    throw new NotFoundError(`Match '${id}' not found`);
  }
  const latestSummary = await InningsSummary.find({ matchId: id, cycle: match.cycle })
    .sort({ innings: -1 })
    .lean();

  res.status(200).json({ match, inningsSummaries: latestSummary });
});

export const getBallsSince = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const sinceRaw = req.query.since ?? '0';
  if (!/^\d+$/.test(String(sinceRaw))) {
    throw new BadRequestError('Query parameter "since" must be a non-negative integer');
  }
  const since = Number.parseInt(String(sinceRaw), 10);
  const limitRaw = req.query.limit ? Number.parseInt(String(req.query.limit), 10) : 2000;
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 2000) : 2000;

  const matchExists = await Match.exists({ matchId: id });
  if (!matchExists) {
    throw new NotFoundError(`Match '${id}' not found`);
  }

  // Mandatory API contract: { "balls": [] } in ascending seq order
  const balls = await Ball.find({
    matchId: id,
    seq: { $gt: since },
  })
    .sort({ seq: 1 })
    .limit(limit)
    .lean();

  res.status(200).json({ balls });
});

export const getSummaries = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const match = await Match.findOne({ matchId: id }).select('cycle').lean();
  if (!match) {
    throw new NotFoundError(`Match '${id}' not found`);
  }
  const summaries = await InningsSummary.find({ matchId: id, cycle: match.cycle })
    .sort({ innings: 1 })
    .lean();
  res.status(200).json({ summaries });
});

export const simulateBall = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { count, forcedOutcome } = req.validatedBody;

  const matchExists = await Match.exists({ matchId: id });
  if (!matchExists) {
    throw new NotFoundError(`Match '${id}' not found`);
  }

  const results = [];
  for (let i = 0; i < count; i++) {
    const step = await matchSimulator.tick(id, {
      manual: true,
      skipLease: true,
      forcedOutcome: i === 0 ? forcedOutcome : undefined,
    });
    if (step) {
      results.push(step.ball);
    }
  }

  const latestMatch = await Match.findOne({ matchId: id }).select('-simulatorLease').lean();

  res.status(200).json({
    simulated: results.length,
    balls: results,
    match: latestMatch,
  });
});
