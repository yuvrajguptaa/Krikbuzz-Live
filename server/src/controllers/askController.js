import { askMatch } from '../services/askMatchService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const askMatchQuestion = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { question } = req.validatedBody;

  const result = await askMatch(id, question);
  res.status(200).json(result);
});
