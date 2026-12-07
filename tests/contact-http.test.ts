import assert from 'node:assert/strict';
import test from 'node:test';
import nodemailer, { type SendMailOptions } from 'nodemailer';

test('Unified contact API routes mailboxes, validates input and reports delivery failures', async (t) => {
  const configuration = {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://unused:unused@127.0.0.1:1/unused',
    AUTH_SECRET: 'contact-http-test-secret-32-characters',
    APP_URL: 'http://localhost:4175',
    TRUST_PROXY: 'false',
    SMTP_HOST: 'smtp.example.test',
    SMTP_PORT: '465',
    SMTP_SECURE: 'true',
    SALES_SMTP_USER: 'sales@example.test',
    SALES_SMTP_PASS: 'test-only-sales-password',
    SALES_MAIL_FROM: 'sales@example.test',
    SALES_EMAIL: 'sales-inbox@example.test',
    SUPPORT_SMTP_USER: 'support@example.test',
    SUPPORT_SMTP_PASS: 'test-only-support-password',
    SUPPORT_MAIL_FROM: 'support@example.test',
    SUPPORT_EMAIL: 'support-inbox@example.test',
  };
  const previous = Object.fromEntries(
    Object.keys(configuration).map((key) => [key, process.env[key]]),
  );
  Object.assign(process.env, configuration);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const { pool } = await import('../apps/back-end/support/src/db/client');
  t.after(() => pool.end());
  t.mock.method(console, 'log', () => {});
  let limited = false;
  t.mock.method(pool, 'query', (async () => ({
    rows: [{ count: limited ? 6 : 1 }],
  })) as unknown as typeof pool.query);
  const messages: SendMailOptions[] = [];
  let fail = false;
  let closes = 0;
  const transport = {
    sendMail: async (message: SendMailOptions) => {
      if (fail) throw new Error('Sensitive provider diagnostic: do not expose');
      messages.push(message);
      return { messageId: 'test-only' };
    },
    close: () => {
      closes += 1;
    },
  };
  t.mock.method(
    nodemailer,
    'createTransport',
    (() => transport) as unknown as typeof nodemailer.createTransport,
  );
  const { app } = await import('../apps/back-end/support/src/app');
  const spec = await (await app.request('/api/openapi.json')).json();
  assert.deepEqual(spec.paths['/contact'].post.security, []);
  assert.ok(spec.paths['/contact'].post.responses['202']);
  const { env } = await import('../apps/back-end/support/src/config/env');
  const input = {
    team: 'sales',
    name: 'Test Person',
    email: 'person@example.test',
    business: 'Example Business',
    phone: '',
    plan: 'BUSINESS',
    message: 'Please arrange a product demonstration.',
    website: '',
  };
  const request = (body: unknown, headers: Record<string, string> = {}) =>
    app.request('http://localhost:4180/api/contact', {
      method: 'POST',
      headers: {
        origin: configuration.APP_URL,
        'content-type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    });

  const sent = await request(input);
  assert.equal(sent.status, 202);
  assert.equal((await sent.json()).data.message, 'Your message has been sent.');
  assert.equal(messages[0].from, configuration.SALES_MAIL_FROM);
  assert.equal(messages[0].to, configuration.SALES_EMAIL);
  assert.deepEqual(messages[0].replyTo, {
    name: input.name,
    address: input.email,
  });
  assert.match(String(messages[0].text), /Selected plan: BUSINESS/);

  assert.equal((await request({ ...input, team: 'support' })).status, 202);
  assert.equal(messages[1].from, configuration.SUPPORT_MAIL_FROM);
  assert.equal(messages[1].to, configuration.SUPPORT_EMAIL);
  assert.equal(
    (await request({ ...input, website: 'spam.example' })).status,
    400,
  );
  assert.equal((await request({ ...input, email: 'invalid' })).status, 400);
  assert.equal((await request({ ...input, plan: 'INVENTED' })).status, 400);
  assert.equal(
    (await request(input, { origin: 'https://foreign.example' })).status,
    403,
  );
  assert.equal(
    (await request(input, { 'content-type': 'text/plain' })).status,
    415,
  );
  assert.equal(
    (await request({ ...input, message: 'x'.repeat(12000) })).status,
    413,
  );
  assert.equal(messages.length, 2);

  fail = true;
  const failure = await request(input);
  assert.equal(failure.status, 502);
  assert.doesNotMatch(await failure.text(), /Sensitive provider diagnostic/);
  assert.equal(closes, 3);
  fail = false;
  env.SALES_SMTP_PASS = '';
  assert.equal((await request(input)).status, 503);
  assert.equal(messages.length, 2);
  limited = true;
  const capped = await request(input);
  assert.equal(capped.status, 429);
  assert.equal(capped.headers.get('retry-after'), '60');
});
