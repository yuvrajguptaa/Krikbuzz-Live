import { postChatMessage, getChatHistory } from '../services/chatService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const sendChatMessage = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { text } = req.validatedBody;

  const message = await postChatMessage({
    matchId: id,
    user: req.user,
    text,
  });

  res.status(201).json({ message });
});

export const listChatMessages = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const limit = req.query.limit ? Math.min(Number(req.query.limit) || 50, 100) : 50;
  const messages = await getChatHistory(id, limit);
  res.status(200).json({ messages });
});
