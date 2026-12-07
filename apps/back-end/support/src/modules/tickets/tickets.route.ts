import { createHash } from 'node:crypto';
import {
  assignmentSchema,
  canTransition,
  messageSchema,
  pageSchema,
  ticketSchema,
  transitionSchema,
} from '@hex-support/contracts';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { audit, notify, rows, transaction } from '../../db/client';
import { requireStaff } from '../../middleware/auth';
import type { AppEnv } from '../../types/context';
import { businessMinutesBetween } from './sla.service';
import {
  attachFiles,
  createTicket,
  resumedDeadline,
  settingsFor,
  ticketEvent,
  ticketFor,
} from './tickets.service';

export const tickets = new Hono<AppEnv>();

tickets.get('/', async (c) => {
  const actor = c.get('actor');
  if (actor.staffRole) {
    requireStaff(actor);
  }
  const options = pageSchema.parse(c.req.query());
  const result = await transaction(async (db) => {
    const values: unknown[] = [];
    const clauses: string[] = [];
    const add = (sql: string, value: unknown) => {
      values.push(value);
      clauses.push(sql.replace('?', `$${values.length}`));
    };
    if (!actor.staffRole) {
      add('tenant_id=?', actor.tenantId);
      add('requester_id=?', actor.id);
    }
    if (options.status) {
      add('status=?', options.status);
    }
    if (options.priority) {
      add('priority=?', options.priority);
    }
    if (options.q) {
      values.push(`%${options.q}%`);
      clauses.push(
        `(subject ILIKE $${values.length} OR reference ILIKE $${values.length} OR company_name ILIKE $${values.length} OR requester_email ILIKE $${values.length} OR company_tin ILIKE $${values.length})`,
      );
    }
    if (options.assigned === 'me') {
      add('assignee_id=?', actor.id);
    }
    if (options.assigned === 'unassigned') {
      clauses.push('assignee_id IS NULL');
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [count] = await rows<{ total: number }>(
      db,
      `SELECT count(*)::int AS total FROM support.tickets ${where}`,
      values,
    );
    const items = await rows(
      db,
      `SELECT id,reference,subject,category,priority,status,requester_name,company_name,submitted_via,tenant_id,assignee_id,updated_at,first_response_due,resolution_due,first_response_at,version FROM support.tickets ${where} ORDER BY updated_at DESC,id LIMIT 25 OFFSET $${values.length + 1}`,
      [...values, (options.page - 1) * 25],
    );
    return { items, total: count.total, page: options.page };
  }, actor);
  return c.json({ data: result });
});

tickets.post('/', async (c) => {
  const actor = c.get('actor');
  if (actor.staffRole) {
    throw new HTTPException(403, {
      message: 'Create tickets from a customer account',
    });
  }
  const input = ticketSchema.parse(await c.req.json());
  const key = z.string().min(8).max(100).parse(c.req.header('idempotency-key'));
  const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const ticket = await transaction(async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
      `${actor.tenantId}:${actor.id}:${key}`,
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
      return ticketFor(db, previous.resource_id, actor);
    }
    const created = await createTicket(db, actor, input);
    await db.query(
      'INSERT INTO support.idempotency(actor_id,tenant_id,key,request_hash,resource_id) VALUES($1,$2,$3,$4,$5)',
      [actor.id, actor.tenantId, key, hash, created.id],
    );
    return created;
  }, actor);
  return c.json({ data: { id: ticket.id, reference: ticket.reference } }, 201);
});

tickets.get('/:id', async (c) => {
  const actor = c.get('actor');
  return c.json({
    data: await transaction(async (db) => {
      const ticket = await ticketFor(db, c.req.param('id'), actor);
      const messages = await rows(
        db,
        'SELECT id,author_name,author_id,body,internal,created_at FROM support.ticket_messages WHERE ticket_id=$1 ORDER BY created_at,id',
        [ticket.id],
      );
      const attachments = await rows(
        db,
        "SELECT a.id,a.filename,a.size,a.message_id FROM support.attachments a JOIN support.ticket_messages m ON m.id=a.message_id WHERE a.ticket_id=$1 AND a.state='clean'",
        [ticket.id],
      );
      const events = await rows(
        db,
        `SELECT id,actor_name,kind,created_at,CASE WHEN $2::boolean THEN data ELSE CASE WHEN kind='status_changed' THEN jsonb_build_object('status',data->>'status') ELSE '{}'::jsonb END END AS data FROM support.ticket_events WHERE ticket_id=$1 AND ($2::boolean OR kind IN ('created','status_changed')) ORDER BY id`,
        [ticket.id, Boolean(actor.staffRole)],
      );
      return {
        ...ticket,
        requester_email: actor.staffRole ? ticket.requester_email : undefined,
        messages,
        attachments,
        events,
      };
    }, actor),
  });
});

tickets.post('/:id/messages', async (c) => {
  const actor = c.get('actor');
  const input = messageSchema.parse(await c.req.json());
  if (input.internal) {
    requireStaff(actor);
  }
  const result = await transaction(async (db) => {
    const ticket = await ticketFor(db, c.req.param('id'), actor, true);
    if (ticket.status === 'closed') {
      throw new HTTPException(409, {
        message: 'This ticket is closed. Create a new request.',
      });
    }
    if (
      ticket.submitted_via === 'public' &&
      !input.internal &&
      input.attachments.length
    ) {
      throw new HTTPException(400, {
        message:
          'Replies to public requests are delivered by email. File attachments are supported in internal notes only.',
      });
    }
    const [message] = await rows<{ id: string }>(
      db,
      'INSERT INTO support.ticket_messages(ticket_id,author_id,author_name,body,internal) VALUES($1,$2,$3,$4,$5) RETURNING id',
      [ticket.id, actor.id, actor.name, input.body, input.internal],
    );
    await attachFiles(db, input.attachments, actor, ticket.id, message.id);
    const responded = Boolean(actor.staffRole && !input.internal);
    let status = ticket.status;
    if (!actor.staffRole && ['waiting_customer', 'resolved'].includes(status)) {
      status = 'in_progress';
    }
    const due =
      status === 'in_progress'
        ? await resumedDeadline(db, ticket)
        : ticket.resolution_due;
    await db.query(
      `UPDATE support.tickets SET updated_at=now(),version=version+1,status=$2,first_response_at=CASE WHEN $3 THEN COALESCE(first_response_at,now()) ELSE first_response_at END,resolved_at=CASE WHEN $2='in_progress' THEN NULL ELSE resolved_at END,resolution_due=$4,paused_at=CASE WHEN $2='in_progress' THEN NULL ELSE paused_at END,resolution_remaining_minutes=CASE WHEN $2='in_progress' THEN NULL ELSE resolution_remaining_minutes END WHERE id=$1`,
      [ticket.id, status, responded, due],
    );
    if (status !== ticket.status) {
      await ticketEvent(db, actor, ticket.id, 'status_changed', { status });
    }
    if (responded && ticket.requester_email) {
      await notify(db, 'ticket_reply', {
        to: ticket.requester_email,
        reference: ticket.reference,
        ticketId: ticket.id,
        body: input.body,
        author: actor.name,
      });
    }
    await audit(
      db,
      actor,
      input.internal ? 'internal_note' : 'ticket_reply',
      ticket.id,
    );
    return { id: message.id };
  }, actor);
  return c.json({ data: result }, 201);
});

tickets.post('/:id/transition', async (c) => {
  const actor = c.get('actor');
  const input = transitionSchema.parse(await c.req.json());
  await transaction(async (db) => {
    const ticket = await ticketFor(db, c.req.param('id'), actor, true);
    if (actor.staffRole) {
      requireStaff(actor);
    }
    if (ticket.version !== input.version) {
      throw new HTTPException(409, {
        message: 'Ticket changed. Refresh before updating.',
      });
    }
    if (!canTransition(actor, ticket.status, input.status)) {
      throw new HTTPException(409, {
        message: 'This status transition is not allowed',
      });
    }
    const remaining =
      input.status === 'waiting_customer'
        ? businessMinutesBetween(
            new Date(),
            new Date(ticket.resolution_due),
            await settingsFor(db),
          )
        : null;
    const due =
      input.status !== 'waiting_customer'
        ? await resumedDeadline(db, ticket)
        : ticket.resolution_due;
    await db.query(
      `UPDATE support.tickets SET status=$2,version=version+1,updated_at=now(),resolved_at=CASE WHEN $2='resolved' THEN now() WHEN $2='in_progress' THEN NULL ELSE resolved_at END,paused_at=CASE WHEN $2='waiting_customer' THEN COALESCE(paused_at,now()) ELSE NULL END,resolution_due=$3,resolution_remaining_minutes=$4 WHERE id=$1`,
      [ticket.id, input.status, due, remaining],
    );
    await ticketEvent(db, actor, ticket.id, 'status_changed', {
      status: input.status,
    });
    await audit(db, actor, 'ticket_status', ticket.id, input);
    if (ticket.requester_email) {
      await notify(db, 'ticket_status', {
        to: ticket.requester_email,
        reference: ticket.reference,
        status: input.status,
        ticketId: ticket.id,
      });
    }
  }, actor);
  return c.json({ data: { ok: true } });
});

tickets.post('/:id/assignment', async (c) => {
  const actor = c.get('actor');
  requireStaff(actor);
  const input = assignmentSchema.parse(await c.req.json());
  await transaction(async (db) => {
    const ticket = await ticketFor(db, c.req.param('id'), actor, true);
    if (ticket.version !== input.version) {
      throw new HTTPException(409, {
        message: 'Ticket changed. Refresh first.',
      });
    }
    let assigneeTenant: string | null = null;
    if (input.assigneeId) {
      const [member] = await rows<{ tenant_id: string }>(
        db,
        "SELECT tenant_id FROM support.staff_members WHERE user_id=$1 AND active AND role IN ('agent','manager','admin')",
        [input.assigneeId],
      );
      if (!member) {
        throw new HTTPException(400, {
          message: 'Assignee is not an active support agent',
        });
      }
      assigneeTenant = member.tenant_id;
    }
    if (
      actor.staffRole === 'agent' &&
      (input.assigneeId !== actor.id ||
        (ticket.assignee_id && ticket.assignee_id !== actor.id))
    ) {
      throw new HTTPException(403, {
        message: 'Only managers can reassign tickets',
      });
    }
    await db.query(
      'UPDATE support.tickets SET assignee_id=$2,assignee_tenant=$3,priority=COALESCE($4,priority),version=version+1,updated_at=now() WHERE id=$1',
      [ticket.id, input.assigneeId, assigneeTenant, input.priority],
    );
    await ticketEvent(db, actor, ticket.id, 'assignment_changed', input);
    await audit(db, actor, 'ticket_assignment', ticket.id, input);
  }, actor);
  return c.json({ data: { ok: true } });
});
