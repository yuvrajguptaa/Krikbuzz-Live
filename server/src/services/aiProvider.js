import Groq from 'groq-sdk';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

let groqClient = null;
let customAdapter = null; // For deterministic unit/integration testing

export function setCustomAIAdapter(adapter) {
  customAdapter = adapter;
}

export function clearCustomAIAdapter() {
  customAdapter = null;
}

function getGroqClient() {
  if (!groqClient && env.GROQ_API_KEY) {
    groqClient = new Groq({ apiKey: env.GROQ_API_KEY });
  }
  return groqClient;
}

export function getAIStatus() {
  if (customAdapter) {
    return { provider: 'custom-test-adapter', configured: true, mode: 'test' };
  }
  if (env.AI_PROVIDER === 'groq' && env.GROQ_API_KEY) {
    return { provider: 'groq', model: env.GROQ_MODEL, configured: true, mode: 'live' };
  }
  if (env.AI_PROVIDER === 'gemini' && env.GEMINI_API_KEY) {
    return { provider: 'gemini', model: env.GEMINI_MODEL, configured: true, mode: 'live' };
  }
  if (env.AI_ALLOW_MOCK || env.AI_PROVIDER === 'mock') {
    return { provider: 'mock', configured: true, mode: 'mock' };
  }
  return { provider: env.AI_PROVIDER, configured: false, mode: 'unconfigured' };
}

function withTimeout(promise, ms) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`AI request timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

async function callGroq({ systemPrompt, userPrompt, temperature = 0.2, jsonMode = false, maxTokens = 200 }) {
  const client = getGroqClient();
  if (!client) throw new Error('GROQ_API_KEY is not configured');

  const params = {
    model: env.GROQ_MODEL,
    temperature,
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  };

  if (jsonMode) {
    params.response_format = { type: 'json_object' };
  }

  const response = await client.chat.completions.create(params);
  return response.choices?.[0]?.message?.content?.trim() || '';
}

async function callGemini({ systemPrompt, userPrompt, temperature = 0.2, jsonMode = false, maxTokens = 200 }) {
  if (!env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
  const body = {
    system_instruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature,
      maxOutputTokens: maxTokens,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Gemini API error (${res.status}): ${text.slice(0, 150)}`);
  }

  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
}

/**
 * Unified AI completion helper with timeout, provider fallback, and optional explicit test mock.
 */
export async function generateCompletion({
  systemPrompt,
  userPrompt,
  temperature = 0.2,
  jsonMode = false,
  maxTokens = 220,
  timeoutMs = env.AI_TIMEOUT_MS,
  purpose = 'general',
}) {
  if (customAdapter) {
    return withTimeout(
      customAdapter({ systemPrompt, userPrompt, temperature, jsonMode, maxTokens, purpose }),
      timeoutMs
    );
  }

  const provider = env.AI_PROVIDER;

  if (provider === 'groq' && env.GROQ_API_KEY) {
    try {
      const content = await withTimeout(
        callGroq({ systemPrompt, userPrompt, temperature, jsonMode, maxTokens }),
        timeoutMs
      );
      return { text: content, provider: `groq:${env.GROQ_MODEL}` };
    } catch (err) {
      logger.warn({ err: err.message, purpose }, 'Groq call failed');
      if (env.GEMINI_API_KEY) {
        const content = await withTimeout(
          callGemini({ systemPrompt, userPrompt, temperature, jsonMode, maxTokens }),
          timeoutMs
        );
        return { text: content, provider: `gemini:${env.GEMINI_MODEL}` };
      }
      throw err;
    }
  }

  if (provider === 'gemini' && env.GEMINI_API_KEY) {
    const content = await withTimeout(
      callGemini({ systemPrompt, userPrompt, temperature, jsonMode, maxTokens }),
      timeoutMs
    );
    return { text: content, provider: `gemini:${env.GEMINI_MODEL}` };
  }

  throw new Error('AI_PROVIDER_UNCONFIGURED');
}
