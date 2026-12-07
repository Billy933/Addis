import assert from 'node:assert/strict';
import test from 'node:test';
import { assistantResponseSchema } from '@hex-support/contracts';

test('Public assistant HTTP contract, request limits and provider budget', async (t) => {
  const configuration = {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://unused:unused@127.0.0.1:1/unused',
    AUTH_SECRET: 'assistant-http-test-secret-32-characters',
    APP_URL: 'http://localhost:4175',
    TRUST_PROXY: 'false',
    GROQ_API_KEY: 'test-key',
    GROQ_MODEL: 'openai/gpt-oss-20b',
    GROQ_TIMEOUT_MS: '1000',
    GROQ_MAX_COMPLETION_TOKENS: '1536',
    ASSISTANT_REQUESTS_PER_MINUTE: '6',
    ASSISTANT_DAILY_REQUEST_LIMIT: '1',
  };
  const previous = Object.fromEntries(
    Object.keys(configuration).map((key) => [key, process.env[key]]),
  );
  Object.assign(process.env, configuration);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  const { pool } = await import('../apps/back-end/support/src/db/client');
  t.after(() => pool.end());
  t.mock.method(console, 'log', () => {});
  let providerAttempts = 0;
  let ipLimited = false;
  const guide = {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'invoice',
    locale: 'en',
    title: 'Invoices',
    summary: 'Create invoices.',
    body: 'Select New invoice.',
  };
  const query = async (text: unknown) => {
    const sql = String(text);
    if (sql.includes('WITH documents')) {
      return { rows: [guide] };
    }
    if (sql.includes("interval '24 hours'")) {
      return { rows: [{ count: ++providerAttempts }] };
    }
    if (sql.includes("interval '1 minute'")) {
      return { rows: [{ count: ipLimited ? 7 : 1 }] };
    }
    throw new Error('Unexpected database query');
  };
  t.mock.method(pool, 'query', query as unknown as typeof pool.query);
  const provider = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      choices: [
        {
          finish_reason: 'stop',
          message: {
            content: JSON.stringify({
              supported: true,
              answer: 'Select New invoice.',
              sourceIds: [guide.id],
            }),
          },
        },
      ],
      usage: { total_tokens: 100 },
    }),
  );
  const { app } = await import('../apps/back-end/support/src/app');
  const request = (body: unknown, headers: Record<string, string> = {}) =>
    app.request('http://localhost:4180/api/public/assistant/answers', {
      method: 'POST',
      headers: {
        origin: configuration.APP_URL,
        'content-type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    });

  const response = await request({ question: 'Create an invoice' });
  assert.equal(response.status, 200);
  assert.ok(response.headers.get('x-request-id'));
  const { data } = await response.json();
  assert.equal(assistantResponseSchema.parse(data).status, 'answered');
  assert.equal(provider.mock.callCount(), 1);

  const capped = await request({ question: 'Create an invoice' });
  assert.equal(capped.status, 200);
  assert.equal((await capped.json()).data.reason, 'limited');
  assert.equal(provider.mock.callCount(), 1);

  ipLimited = true;
  const limited = await request({ question: 'Create an invoice' });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '60');
  ipLimited = false;
  assert.equal(
    (
      await request(
        { question: 'Create an invoice' },
        { origin: 'https://foreign.test' },
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        { question: 'Create an invoice' },
        { 'content-type': 'text/plain' },
      )
    ).status,
    415,
  );
  assert.equal(
    (
      await request({
        question: 'Create an invoice',
        history: Array(5).fill('Earlier question'),
      })
    ).status,
    400,
  );
  assert.equal((await request({ question: 'x'.repeat(17000) })).status, 413);
  assert.equal(provider.mock.callCount(), 1);
});
