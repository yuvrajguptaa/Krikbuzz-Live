import { z } from 'zod';

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const predictionSchema = z.object({
  innings: z.coerce.number().int().min(1).max(2),
  over: z.coerce.number().int().min(1).max(20),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

export const chatSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(300, 'Message cannot exceed 300 characters'),
});

export const askSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, 'Question is too short')
    .max(400, 'Question cannot exceed 400 characters'),
});

export const simulateSchema = z
  .object({
    count: z.coerce.number().int().min(1).max(30).optional().default(1),
    forcedOutcome: z
      .object({
        batterRuns: z.number().int().min(0).max(6).default(0),
        extras: z.number().int().min(0).max(5).default(0),
        extrasType: z.enum(['none', 'wide', 'noball']).default('none'),
        isLegal: z.boolean().default(true),
        isWicket: z.boolean().default(false),
        dismissalType: z.string().max(40).optional().default(''),
      })
      .optional(),
  })
  .optional()
  .default({});
