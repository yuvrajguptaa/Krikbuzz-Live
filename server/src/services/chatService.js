import { Chat } from '../models/Chat.js';
import { Match } from '../models/Match.js';
import { chatSlidingWindow } from '../middleware/rateLimits.js';
import { moderateChatMessage } from './moderationService.js';
import { eventBus } from './eventBus.js';
import {
  NotFoundError,
  TooManyRequestsError,
  UnprocessableEntityError,
} from '../utils/errors.js';

export async function postChatMessage({ matchId, user, text }) {
  const matchExists = await Match.exists({ matchId });
  if (!matchExists) {
    throw new NotFoundError(`Match '${matchId}' not found`);
  }

  // Sliding-window rate limit: exact 5 attempts per user per 10 seconds
  const userKey = user._id.toString();
  const limitResult = chatSlidingWindow.consume(userKey);
  if (!limitResult.allowed) {
    throw new TooManyRequestsError(
      `Rate limit exceeded: max 5 messages per 10 seconds. Try again in ${limitResult.retryAfterSec}s.`,
      { retryAfterSec: limitResult.retryAfterSec }
    );
  }

  // Run AI moderation (fail-closed -> throws 503 if unavailable)
  const moderation = await moderateChatMessage(text);
  if (!moderation.allowed) {
    // Store blocked audit record (NEVER published to live chat or history)
    await Chat.create({
      userId: user._id,
      userName: user.name,
      matchId,
      text: text.slice(0, 300),
      moderationStatus: 'blocked',
      moderationReason: moderation.reason || 'Policy violation',
    }).catch(() => {});

    throw new UnprocessableEntityError(
      `Message blocked by moderation: ${moderation.reason}`,
      { reason: moderation.reason }
    );
  }

  const chatDoc = await Chat.create({
    userId: user._id,
    userName: user.name,
    matchId,
    text: text.trim(),
    moderationStatus: 'approved',
  });

  const messagePayload = {
    id: chatDoc._id.toString(),
    userId: user._id.toString(),
    userName: user.name,
    matchId,
    text: chatDoc.text,
    moderationStatus: 'approved',
    createdAt: chatDoc.createdAt.toISOString(),
  };

  eventBus.publish(matchId, {
    type: 'chat',
    matchId,
    message: messagePayload,
  });

  return messagePayload;
}

export async function getChatHistory(matchId, limit = 50) {
  const docs = await Chat.find({ matchId, moderationStatus: 'approved' })
    .sort({ createdAt: -1 })
    .limit(Math.min(limit, 100))
    .lean();

  return docs.reverse().map((doc) => ({
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    userName: doc.userName,
    matchId: doc.matchId,
    text: doc.text,
    moderationStatus: doc.moderationStatus,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
  }));
}

export async function getModerationStats(matchId = null) {
  const filter = matchId ? { matchId } : {};
  const [approved, blocked] = await Promise.all([
    Chat.countDocuments({ ...filter, moderationStatus: 'approved' }),
    Chat.countDocuments({ ...filter, moderationStatus: 'blocked' }),
  ]);
  return { approved, blocked, total: approved + blocked };
}
