import mongoose from 'mongoose';
import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import { Ball } from '../models/Ball.js';
import { scorePredictionBucket } from '../simulator/cricketEngine.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';
import { eventBus } from './eventBus.js';
import { logger } from '../config/logger.js';

export async function submitPrediction({ userId, matchId, innings, over, bucket }) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new NotFoundError(`Match '${matchId}' not found`);
  }

  if (match.status === 'completed') {
    throw new BadRequestError('Match is completed. Wait for the next cycle to predict.');
  }

  if (over > match.maxOvers) {
    throw new BadRequestError(`Over must be between 1 and ${match.maxOvers}`);
  }

  // Must match current active innings (or upcoming innings 2 during innings break)
  const allowedInnings = match.status === 'innings_break' ? 2 : match.currentInnings;
  if (innings !== allowedInnings) {
    throw new BadRequestError(
      `Predictions are currently accepted only for innings ${allowedInnings}`
    );
  }

  // Reject predictions for overs already locked (first ball bowled, including illegal deliveries)
  const isLockedInWindow = (match.predictionWindow?.lockedOvers || []).some(
    (item) => item.innings === innings && item.over === over
  );
  if (isLockedInWindow) {
    throw new ConflictError(`Prediction window for innings ${innings}, over ${over} is already locked`);
  }

  // Double-check against persisted balls in case of race condition right at over start
  const existingBallInOver = await Ball.exists({
    matchId,
    cycle: match.cycle,
    innings,
    over,
  });
  if (existingBallInOver) {
    throw new ConflictError(`Over ${over} of innings ${innings} has already started`);
  }

  // Ensure over is not in the past
  const scorecard = match.inningsScorecards.find((s) => s.innings === innings);
  const completedOvers = scorecard ? Math.floor(scorecard.legalBalls / 6) : 0;
  if (over <= completedOvers) {
    throw new BadRequestError(`Over ${over} has already finished`);
  }

  // Rely on unique compound index (userId, matchId, cycle, innings, over) for concurrency safety
  try {
    const prediction = await Prediction.create({
      userId,
      matchId,
      cycle: match.cycle,
      innings,
      over,
      bucket,
      status: 'pending',
    });

    // Re-check race condition: if a ball for this over committed concurrently during create, roll back
    const racedBall = await Ball.exists({
      matchId,
      cycle: match.cycle,
      innings,
      over,
    });
    if (racedBall) {
      await Prediction.deleteOne({ _id: prediction._id });
      throw new ConflictError(`Over ${over} started while your prediction was being submitted`);
    }

    return prediction;
  } catch (err) {
    if (err?.code === 11000) {
      throw new ConflictError(
        `You have already submitted a prediction for innings ${innings}, over ${over}`
      );
    }
    throw err;
  }
}

/**
 * Concurrency-safe, idempotent prediction settlement.
 * Uses conditional update (status: 'pending' -> 'settled') so points can NEVER be awarded twice.
 */
export async function settleOverPredictions({ matchId, cycle, innings, over, actualRuns }) {
  const pendingPredictions = await Prediction.find({
    matchId,
    cycle,
    innings,
    over,
    status: 'pending',
  }).lean();

  if (pendingPredictions.length === 0) return { settledCount: 0 };

  let settledCount = 0;
  const now = new Date();

  for (const pred of pendingPredictions) {
    const { actualBucket, points } = scorePredictionBucket(pred.bucket, actualRuns);

    // Atomic compare-and-swap prevents double settlement across concurrent calls/instances
    const updated = await Prediction.findOneAndUpdate(
      { _id: pred._id, status: 'pending' },
      {
        $set: {
          actualRuns,
          actualBucket,
          points,
          status: 'settled',
          settledAt: now,
        },
      },
      { new: true }
    );

    if (updated) settledCount += 1;
  }

  if (settledCount > 0) {
    logger.info({ matchId, cycle, innings, over, actualRuns, settledCount }, 'Settled over predictions');
    const leaderboardData = await getLeaderboard(matchId);
    eventBus.publish(matchId, {
      type: 'leaderboard',
      matchId,
      cycle,
      innings,
      over,
      actualRuns,
      ...leaderboardData,
      updatedAt: now.toISOString(),
    });
  }

  return { settledCount };
}

/**
 * Derives leaderboard directly from settled predictions (source of truth -> impossible to double-count).
 */
export async function getLeaderboard(matchId, currentUserId = null) {
  const rows = await Prediction.aggregate([
    { $match: { matchId, status: 'settled' } },
    {
      $group: {
        _id: '$userId',
        totalPoints: { $sum: '$points' },
        totalPredictions: { $sum: 1 },
        correctPredictions: {
          $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] },
        },
        adjacentPredictions: {
          $sum: { $cond: [{ $eq: ['$points', 3] }, 1, 0] },
        },
      },
    },
    { $sort: { totalPoints: -1, correctPredictions: -1, totalPredictions: 1 } },
    { $limit: 100 },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'user',
      },
    },
    { $unwind: '$user' },
    {
      $project: {
        _id: 0,
        userId: { $toString: '$_id' },
        name: '$user.name',
        totalPoints: 1,
        totalPredictions: 1,
        correctPredictions: 1,
        adjacentPredictions: 1,
      },
    },
  ]);

  const leaderboard = rows.map((row, idx) => ({
    rank: idx + 1,
    ...row,
    accuracy:
      row.totalPredictions > 0
        ? Number(((row.correctPredictions / row.totalPredictions) * 100).toFixed(1))
        : 0,
  }));

  let myRank = null;
  if (currentUserId) {
    const idStr = currentUserId instanceof mongoose.Types.ObjectId ? currentUserId.toString() : String(currentUserId);
    const mine = leaderboard.find((entry) => entry.userId === idStr);
    myRank = mine || null;
  }

  return {
    matchId,
    leaderboard,
    myRank,
  };
}

export async function getUserPredictions(matchId, userId, limit = 50) {
  return Prediction.find({ matchId, userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}
