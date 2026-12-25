import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const isTest = process.env.NODE_ENV === 'test';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MONGO_URI: z.string().default(isTest ? 'mongodb://127.0.0.1:27017/krikbuzz-live-test' : 'mongodb://127.0.0.1:27017/krikbuzz-live'),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters')
    .default(
      process.env.NODE_ENV === 'production'
        ? ''
        : 'dev-only-krikbuzz-secret-change-in-production-2026'
    ),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_URL: z.string().default('http://localhost:5173'),

  AI_PROVIDER: z.enum(['groq', 'gemini', 'mock']).default('groq'),
  GROQ_API_KEY: z.string().optional().default(''),
  GROQ_MODEL: z.string().default('llama-3.1-8b-instant'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.0-flash'),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
  AI_MAX_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(3),
  AI_ALLOW_MOCK: z
    .string()
    .optional()
    .transform((v) => v === 'true')
    .default('false'),

  REDIS_URL: z.string().optional().default(''),

  SIMULATOR_ENABLED: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? true : v === 'true'))
    .default('true'),
  BALL_INTERVAL_MS: z.coerce.number().int().min(200).max(60000).default(3000),
  INSTANCE_ID: z.string().default(`node-${process.pid}`),

  ADMIN_EMAIL: z.string().optional().default(''),
  ADMIN_PASSWORD: z.string().optional().default(''),
  ADMIN_NAME: z.string().optional().default('Match Admin'),

  VAPID_PUBLIC_KEY: z.string().optional().default(''),
  VAPID_PRIVATE_KEY: z.string().optional().default(''),
  VAPID_SUBJECT: z.string().optional().default('mailto:admin@krikbuzz.live'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

if (env.NODE_ENV === 'production' && (!env.JWT_SECRET || env.JWT_SECRET.startsWith('dev-only-'))) {
  throw new Error('FATAL: A strong JWT_SECRET must be set in production.');
}

export function getAllowedOrigins() {
  return env.CLIENT_URL.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}
