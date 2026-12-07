import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { streamSSE } from 'hono/streaming';
import { z } from 'zod';
import { customerTenants, env } from '../config/env';
import { pool, rows, transaction } from '../db/client';
import { openApiDocument } from '../docs/openapi';
import { authenticate, authFor } from '../middleware/auth';
import { publicAssistant } from '../modules/assistant/assistant.route';
import { files } from '../modules/attachments/attachments.route';
import { chat } from '../modules/chat/chat.route';
import { contactRoutes } from '../modules/contact/contact.route';
import { cmsAdmin, publicCms } from '../modules/cms/cms.route';
import {
  knowledgeAdmin,
  publicKnowledge,
} from '../modules/knowledge/knowledge.route';
import { staff } from '../modules/staff/staff.route';
import { publicStatus, statusAdmin } from '../modules/status/status.route';
import { publicTickets } from '../modules/tickets/public-tickets.route';
import { tickets } from '../modules/tickets/tickets.route';
import type { AppEnv } from '../types/context';

export const apiRoutes = new Hono<AppEnv>();

apiRoutes.get('/api/health/live', (c) => c.json({ data: { ok: true } }));

apiRoutes.get('/api/health/ready', async (c) => {
  await pool.query('SELECT 1 FROM support.settings LIMIT 1');
  return c.json({ data: { ok: true } });
});

apiRoutes.get('/api/config', (c) =>
  c.json({
    data: {
      customerTenants,
      staffTenant: env.AUTH_STAFF_TENANT,
      attachments: Boolean(env.S3_BUCKET && env.SCAN_URL),
      email: Boolean(env.RESEND_API_KEY && env.EMAIL_FROM),
    },
  }),
);

apiRoutes.get('/api/openapi.json', (c) => c.json(openApiDocument));

apiRoutes.route('/api/public', publicKnowledge);
apiRoutes.route('/api/public', publicCms);
apiRoutes.route('/api/public', publicAssistant);

apiRoutes.route('/api/public', publicStatus);
apiRoutes.route('/api/public', publicTickets);
apiRoutes.route('/api', contactRoutes);

apiRoutes.all('/api/auth/:mode/:tenant/*', async (c) => {
  const mode = z.enum(['customer', 'staff']).parse(c.req.param('mode'));
  const tenant = c.req.param('tenant');
  const action = c.req.path.split('/').slice(5).join('/');
  const allowed = new Set([
    'sign-in',
    'sign-out',
    'forgot-password',
    'reset-password',
    'change-password',
    'set-password',
  ]);
  if (c.req.method !== 'POST' || !allowed.has(action)) {
    throw new HTTPException(404, { message: 'Authentication route not found' });
  }
  const auth = authFor(mode, tenant);
  const url = new URL(c.req.url);
  const paths: Record<string, string> = {
    'forgot-password': 'password/forgot',
    'reset-password': 'password/reset',
    'change-password': 'password/change',
    'set-password': 'password/set',
  };
  url.pathname = `/${paths[action] || action}`;
  const request = new Request(url, {
    method: c.req.method,
    headers: c.req.raw.headers,
    body: await c.req.text(),
  });
  const response = await auth.routes.fetch(request);
  if (action === 'forgot-password' && response.ok) {
    const data = (await response.json()) as { verificationId?: string };
    return c.json({
      message: 'If the account exists, a recovery code has been sent.',
      verificationId: data.verificationId || randomUUID(),
    });
  }
  return response;
});

apiRoutes.use('/api/*', async (c, next) => {
  c.set('actor', await authenticate(c));
  await next();
});

apiRoutes.get('/api/session', (c) => c.json({ data: c.get('actor') }));

apiRoutes.route('/api/tickets', tickets);

apiRoutes.route('/api/conversations', chat);

apiRoutes.route('/api/attachments', files);

apiRoutes.route('/api/agent', knowledgeAdmin);
apiRoutes.route('/api/agent/cms', cmsAdmin);

apiRoutes.route('/api/agent', statusAdmin);

apiRoutes.route('/api/agent', staff);

apiRoutes.get('/api/events', async (c) => {
  c.header('X-Accel-Buffering', 'no');
  const initial = c.get('actor');
  return streamSSE(c, async (stream) => {
    let active = true;
    let previous = '';
    stream.onAbort(() => {
      active = false;
    });
    const until = Date.now() + 55000;
    while (active && Date.now() < until) {
      const actor = await authenticate(c);
      if (actor.id !== initial.id) {
        break;
      }
      const marker = await transaction(async (db) => {
        const [row] = await rows(
          db,
          'SELECT (SELECT max(updated_at)::text FROM support.tickets) AS tickets,(SELECT max(updated_at)::text FROM support.conversations) AS chats,(SELECT max(updated_at)::text FROM support.incidents) AS incidents',
        );
        return JSON.stringify(row);
      }, actor);
      if (marker !== previous) {
        await stream.writeSSE({ event: 'refresh', data: '{}' });
        previous = marker;
      } else {
        await stream.writeSSE({ event: 'heartbeat', data: '{}' });
      }
      await stream.sleep(5000);
    }
  });
});

apiRoutes.all('/api/*', () => {
  throw new HTTPException(404, { message: 'Endpoint not found' });
});
