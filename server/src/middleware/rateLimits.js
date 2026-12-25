import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many authentication attempts. Please try again later.',
    code: 'AUTH_RATE_LIMITED',
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 5000 : 240,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Rate limit exceeded. Please slow down.',
    code: 'API_RATE_LIMITED',
  },
});

/**
 * Exact sliding-window rate limiter (5 attempts per user per 10 seconds)
 * Counts ALL chat attempts (including blocked ones) as specified by M5.
 */
export class SlidingWindowLimiter {
  constructor(limit = 5, windowMs = 10_000) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.buckets = new Map();
  }

  consume(key, now = Date.now()) {
    const cutoff = now - this.windowMs;
    let timestamps = this.buckets.get(key) || [];
    timestamps = timestamps.filter((ts) => ts > cutoff);

    if (timestamps.length >= this.limit) {
      const retryAfterMs = Math.max(0, timestamps[0] + this.windowMs - now);
      this.buckets.set(key, timestamps);
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs,
        retryAfterSec: Math.ceil(retryAfterMs / 1000),
      };
    }

    timestamps.push(now);
    this.buckets.set(key, timestamps);

    // Periodic pruning when map grows large
    if (this.buckets.size > 5000) {
      for (const [k, list] of this.buckets.entries()) {
        const filtered = list.filter((ts) => ts > cutoff);
        if (filtered.length === 0) this.buckets.delete(k);
        else this.buckets.set(k, filtered);
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.limit - timestamps.length),
      retryAfterMs: 0,
      retryAfterSec: 0,
    };
  }

  reset(key) {
    if (key) this.buckets.delete(key);
    else this.buckets.clear();
  }
}

export const chatSlidingWindow = new SlidingWindowLimiter(5, 10_000);
