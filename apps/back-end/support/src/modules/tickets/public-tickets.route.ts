import { createHash, createHmac } from 'node:crypto';
import { type Actor, publicTicketSchema } from '@hex-support/contracts';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { env } from '../../config/env';
import { audit, rows, transaction } from '../../db/client';
import type { AppEnv } from '../../types/context';
import { createTicket, ticketFor } from './tickets.service';

export const publicTickets = new Hono<AppEnv>();

publicTickets.post('/tickets', bodyLimit({ maxSize: 96 * 1024 }), async (c) => {
  const input = publicTicketSchema.parse(await c.req.json());
  const key = z.uuid().parse(c.req.header('idempotency-key'));
  // A request-scoped identity gives anonymous writes the same forced RLS as account writes.
  // It is never an IAM user, session, or credential for reading a ticket.
  const identity = createHmac('sha256', env.AUTH_SECRET)
    .update(`public-ticket:${key}`)
    .digest();
  identity[6] = (identity[6] & 0x0f) | 0x40;
  identity[8] = (identity[8] & 0x3f) | 0x80;
  const hex = identity.subarray(0, 16).toString('hex');
  const actor: Actor = {
    id: `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`,
    tenantId: env.AUTH_STAFF_TENANT,
    name: input.contactName,
    email: input.contactEmail,
    staffRole: null,
  };
  const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const result = await transaction(async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
      `public:${key}`,
    ]);
    const [previous] = await rows<{
      request_hash: string;
      resource_id: string;
    }>(
      db,
      'SELECT request_hash,resource_id FROM support.idempotency WHERE actor_id=$1 AND tenant_id=$2 AND key=$3',
      [actor.id, actor.tenantId, key],
    );
    if (previous) {
      if (previous.request_hash !== hash) {
        throw new HTTPException(409, {
          message: 'This request key was already used for different content',
        });
      }
      const ticket = await ticketFor(db, previous.resource_id, actor);
      return { reference: ticket.reference };
    }
    // Bound mail delivery per address as well as the IP limit in the HTTP middleware.
    const addressKey = createHmac('sha256', env.AUTH_SECRET)
      .update(`public-email:${input.contactEmail}`)
      .digest('hex');
    const [limit] = await rows<{ count: number }>(
      db,
      "INSERT INTO support.rate_limits(key,count,expires_at) VALUES($1,1,now()+interval '1 hour') ON CONFLICT(key) DO UPDATE SET count=CASE WHEN support.rate_limits.expires_at<now() THEN 1 ELSE support.rate_limits.count+1 END,expires_at=CASE WHEN support.rate_limits.expires_at<now() THEN now()+interval '1 hour' ELSE support.rate_limits.expires_at END RETURNING count",
      [addressKey],
    );
    if (limit.count > 5) {
      c.header('Retry-After', '3600');
      throw new HTTPException(429, {
        message:
          'Too many requests for this email address. Please try again later.',
      });
    }
    const ticket = await createTicket(
      db,
      actor,
      { ...input, attachments: [] },
      input,
    );
    await db.query(
      'INSERT INTO support.idempotency(actor_id,tenant_id,key,request_hash,resource_id) VALUES($1,$2,$3,$4,$5)',
      [actor.id, actor.tenantId, key, hash, ticket.id],
    );
    await audit(db, actor, 'public_ticket_created', ticket.id);
    return { reference: ticket.reference };
  }, actor);
  return c.json({ data: result }, 201);
});
