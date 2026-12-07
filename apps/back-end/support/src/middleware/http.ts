import { createHash, randomUUID } from 'node:crypto';
import type { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import { env } from '../config/env';
import { pool, rows } from '../db/client';
import type { AppEnv } from '../types/context';

export function registerHttpMiddleware(app: Hono<AppEnv>) {
  app.use('*', async (c, next) => {
    const started = Date.now();
    const id = randomUUID();
    c.set('requestId', id);
    c.header('x-request-id', id);
    await next();
    console.log(
      JSON.stringify({
        event: 'request',
        id,
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        ms: Date.now() - started,
      }),
    );
  });
  app.use(
    '*',
    secureHeaders({
      referrerPolicy: 'strict-origin-when-cross-origin',
      ...(env.NODE_ENV === 'production'
        ? {
            contentSecurityPolicy: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:', 'blob:'],
              connectSrc: [
                "'self'",
                ...(env.S3_ENDPOINT
                  ? [new URL(env.S3_ENDPOINT).origin]
                  : env.S3_BUCKET
                    ? [
                        `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com`,
                      ]
                    : []),
              ],
              frameAncestors: ["'none'"],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
            },
          }
        : {}),
    }),
  );
  app.use('/api/*', (c, next) =>
    bodyLimit({
      maxSize:
        c.req.path === '/api/agent/cms/media' ? 8 * 1024 * 1024 : 512 * 1024,
      onError: (c) =>
        c.json(
          { error: 'Request is too large', requestId: c.get('requestId') },
          413,
        ),
    })(c, next),
  );
  app.use('/api/*', async (c, next) => {
    c.header('Cache-Control', 'no-store');
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(c.req.method) &&
      c.req.path !== '/api/public/monitoring'
    ) {
      const origin = c.req.header('origin');
      if (origin !== new URL(env.APP_URL).origin) {
        throw new HTTPException(403, {
          message: 'Request origin is not allowed',
        });
      }
      if (!c.req.header('content-type')?.startsWith('application/json')) {
        throw new HTTPException(415, { message: 'Use application/json' });
      }
    }
    await next();
  });
  app.use('/api/*', async (c, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) {
      await next();
      return;
    }
    const address =
      env.TRUST_PROXY === 'true'
        ? c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || 'proxy'
        : c.env?.incoming?.socket?.remoteAddress || 'local';
    const group =
      c.req.path === '/api/public/assistant/answers'
        ? 'assistant'
        : c.req.path === '/api/contact'
          ? 'contact'
          : c.req.path.startsWith('/api/auth')
            ? 'auth'
            : c.req.path === '/api/public/tickets'
              ? 'intake'
              : c.req.path === '/api/public/monitoring'
                ? 'monitoring'
                : 'write';
    const key = createHash('sha256')
      .update(`${address}:${group}`)
      .digest('hex');
    const limit =
      group === 'assistant'
        ? env.ASSISTANT_REQUESTS_PER_MINUTE
        : group === 'contact'
          ? 5
          : group === 'auth'
            ? 30
            : group === 'intake'
              ? 6
              : group === 'monitoring'
                ? 600
                : 120;
    const [result] = await rows<{ count: number }>(
      pool,
      "INSERT INTO support.rate_limits(key,count,expires_at) VALUES($1,1,now()+interval '1 minute') ON CONFLICT(key) DO UPDATE SET count=CASE WHEN support.rate_limits.expires_at<now() THEN 1 ELSE support.rate_limits.count+1 END,expires_at=CASE WHEN support.rate_limits.expires_at<now() THEN now()+interval '1 minute' ELSE support.rate_limits.expires_at END RETURNING count",
      [key],
    );
    if (result.count > limit) {
      c.header('Retry-After', '60');
      throw new HTTPException(429, {
        message: 'Too many requests. Try again shortly.',
      });
    }
    await next();
  });
}
