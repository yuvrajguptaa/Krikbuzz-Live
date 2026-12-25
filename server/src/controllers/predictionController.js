import {
  submitPrediction,
  getLeaderboard,
  getUserPredictions,
} from '../services/predictionService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createPrediction = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { innings, over, bucket } = req.validatedBody;

  const prediction = await submitPrediction({
    userId: req.user._id,
    matchId: id,
    innings,
    over,
    bucket,
  });

  res.status(201).json({ prediction });
});

export const fetchLeaderboard = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const data = await getLeaderboard(id, req.user?._id || null);
  res.status(200).json(data);
});

export const fetchMyPredictions = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const predictions = await getUserPredictions(id, req.user._id);
  res.status(200).json({ predictions });
});
