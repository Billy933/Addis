import { createHash } from 'node:crypto';
import { assistantRequestSchema } from '@hex-support/contracts';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { env } from '../../config/env';
import { pool, rows } from '../../db/client';
import type { AppEnv } from '../../types/context';
import { answerFromGuides } from './assistant.service';
import { findPublishedGuides } from './retrieval';

export const publicAssistant = new Hono<AppEnv>();

publicAssistant.post(
  '/assistant/answers',
  bodyLimit({ maxSize: 16 * 1024 }),
  async (c) => {
    const input = assistantRequestSchema.parse(await c.req.json());
    const guides = await findPublishedGuides(pool, input);
    const { result, tokens } = await answerFromGuides(input, guides, {
      apiKey: env.GROQ_API_KEY,
      model: env.GROQ_MODEL,
      timeoutMs: env.GROQ_TIMEOUT_MS,
      maxTokens: env.GROQ_MAX_COMPLETION_TOKENS,
      signal: c.req.raw.signal,
      reserveRequest: async () => {
        if (!env.ASSISTANT_DAILY_REQUEST_LIMIT) {
          return false;
        }
        const key = createHash('sha256')
          .update(`assistant-provider:${new Date().toISOString().slice(0, 10)}`)
          .digest('hex');
        const [usage] = await rows<{ count: number }>(
          pool,
          `INSERT INTO support.rate_limits(key, count, expires_at)
         VALUES($1, 1, now() + interval '24 hours')
         ON CONFLICT(key) DO UPDATE SET count = support.rate_limits.count + 1
         RETURNING count`,
          [key],
        );
        return usage.count <= env.ASSISTANT_DAILY_REQUEST_LIMIT;
      },
    });
    console.log(
      JSON.stringify({
        event: 'assistant_answer',
        requestId: c.get('requestId'),
        outcome: result.status,
        ...(result.status === 'guides' ? { reason: result.reason } : {}),
        ...(tokens !== undefined ? { tokens } : {}),
      }),
    );
    return c.json({ data: result });
  },
);
