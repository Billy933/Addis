import type { Actor } from '@hex-support/contracts';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { audit, pool, rows, transaction } from '../../db/client';
import { requireStaff } from '../../middleware/auth';
import type { AppEnv } from '../../types/context';
import { createTicket } from '../tickets/tickets.service';

type Conversation = {
  id: string;
  tenant_id: string;
  requester_id: string;
  requester_name: string;
  requester_email: string | null;
  state: string;
  assignee_id: string | null;
  ticket_id: string | null;
};

async function conversationFor(
  db: Pick<typeof pool, 'query'>,
  id: string,
  actor: Actor,
  lock = false,
) {
  z.uuid().parse(id);
  const [item] = await rows<Conversation>(
    db,
    `SELECT id,tenant_id,requester_id,requester_name,requester_email,state,assignee_id,ticket_id FROM support.conversations WHERE id=$1 ${lock ? 'FOR UPDATE' : ''}`,
    [id],
  );
  if (
    !item ||
    (!actor.staffRole &&
      (item.requester_id !== actor.id || item.tenant_id !== actor.tenantId))
  ) {
    throw new HTTPException(404, { message: 'Conversation not found' });
  }
  if (actor.staffRole) {
    requireStaff(actor);
  }
  return item;
}

export const chat = new Hono<AppEnv>();

chat.get('/availability', async (c) => {
  const [result] = await rows<{ available: boolean }>(
    pool,
    "SELECT EXISTS(SELECT 1 FROM support.staff_members WHERE active AND role IN ('agent','manager','admin') AND available_until>now()) AS available",
  );
  return c.json({ data: result });
});

chat.get('/', async (c) => {
  const actor = c.get('actor');
  if (actor.staffRole) {
    requireStaff(actor);
  }
  return c.json({
    data: await transaction(
      (db) =>
        rows(
          db,
          `SELECT id,requester_name,tenant_id,state,assignee_id,ticket_id,created_at,updated_at FROM support.conversations WHERE state IN ('queued','active') ORDER BY created_at LIMIT 100`,
        ),
      actor,
    ),
  });
});

chat.post('/', async (c) => {
  const actor = c.get('actor');
  if (actor.staffRole) {
    throw new HTTPException(403, {
      message: 'Use a customer account to start a chat',
    });
  }
  const input = z
    .object({ body: z.string().trim().min(1).max(5000) })
    .parse(await c.req.json());
  const result = await transaction(async (db) => {
    const [existing] = await rows<Conversation>(
      db,
      "SELECT id,tenant_id,requester_id,requester_name,requester_email,state,assignee_id,ticket_id FROM support.conversations WHERE tenant_id=$1 AND requester_id=$2 AND state IN ('queued','active')",
      [actor.tenantId, actor.id],
    );
    if (existing) {
      return existing;
    }
    const [available] = await rows<{ available: boolean }>(
      db,
      "SELECT EXISTS(SELECT 1 FROM support.staff_members WHERE active AND role IN ('agent','manager','admin') AND available_until>now()) AS available",
    );
    if (!available.available) {
      throw new HTTPException(409, {
        message: 'No agents are online. Please create a ticket.',
      });
    }
    const [item] = await rows<Conversation>(
      db,
      'INSERT INTO support.conversations(tenant_id,requester_id,requester_name,requester_email) VALUES($1,$2,$3,$4) RETURNING *',
      [actor.tenantId, actor.id, actor.name, actor.email],
    );
    await db.query(
      'INSERT INTO support.conversation_messages(conversation_id,author_id,author_name,body) VALUES($1,$2,$3,$4)',
      [item.id, actor.id, actor.name, input.body],
    );
    return item;
  }, actor);
  return c.json({ data: result }, 201);
});

chat.get('/:id', async (c) => {
  const actor = c.get('actor');
  return c.json({
    data: await transaction(async (db) => {
      const item = await conversationFor(db, c.req.param('id'), actor);
      const messages = await rows(
        db,
        'SELECT id,author_name,author_id,body,created_at FROM support.conversation_messages WHERE conversation_id=$1 ORDER BY id DESC LIMIT 200',
        [item.id],
      );
      return { ...item, messages: messages.reverse() };
    }, actor),
  });
});

chat.post('/:id/messages', async (c) => {
  const actor = c.get('actor');
  const input = z
    .object({ body: z.string().trim().min(1).max(5000) })
    .parse(await c.req.json());
  await transaction(async (db) => {
    const item = await conversationFor(db, c.req.param('id'), actor, true);
    if (!['queued', 'active'].includes(item.state)) {
      throw new HTTPException(409, { message: 'Conversation is closed' });
    }
    if (actor.staffRole && item.assignee_id !== actor.id) {
      throw new HTTPException(403, {
        message: 'Accept or transfer this conversation before replying',
      });
    }
    await db.query(
      'INSERT INTO support.conversation_messages(conversation_id,author_id,author_name,body) VALUES($1,$2,$3,$4)',
      [item.id, actor.id, actor.name, input.body],
    );
    await db.query(
      'UPDATE support.conversations SET updated_at=now() WHERE id=$1',
      [item.id],
    );
  }, actor);
  return c.json({ data: { ok: true } }, 201);
});

chat.post('/:id/assign', async (c) => {
  const actor = c.get('actor');
  requireStaff(actor);
  const { assigneeId } = z
    .object({ assigneeId: z.uuid() })
    .parse(await c.req.json());
  await transaction(async (db) => {
    const item = await conversationFor(db, c.req.param('id'), actor, true);
    if (!['queued', 'active'].includes(item.state)) {
      throw new HTTPException(409, { message: 'Conversation is closed' });
    }
    if (
      item.assignee_id &&
      item.assignee_id !== actor.id &&
      !['manager', 'admin'].includes(actor.staffRole || '')
    ) {
      throw new HTTPException(403, {
        message: 'Conversation belongs to another agent',
      });
    }
    const [member] = await rows<{ tenant_id: string }>(
      db,
      "SELECT tenant_id FROM support.staff_members WHERE user_id=$1 AND active AND role IN ('agent','manager','admin') AND available_until>now()",
      [assigneeId],
    );
    if (!member) {
      throw new HTTPException(409, { message: 'Select an available agent' });
    }
    await db.query(
      "UPDATE support.conversations SET assignee_id=$2,assignee_tenant=$3,state='active',updated_at=now() WHERE id=$1",
      [item.id, assigneeId, member.tenant_id],
    );
    await audit(db, actor, 'chat_assigned', item.id, { assigneeId });
  }, actor);
  return c.json({ data: { ok: true } });
});

chat.post('/:id/close', async (c) => {
  const actor = c.get('actor');
  await transaction(async (db) => {
    const item = await conversationFor(db, c.req.param('id'), actor, true);
    await db.query(
      "UPDATE support.conversations SET state='closed',updated_at=now() WHERE id=$1 AND state IN ('queued','active')",
      [item.id],
    );
    await audit(db, actor, 'chat_closed', item.id);
  }, actor);
  return c.json({ data: { ok: true } });
});

chat.post('/:id/convert', async (c) => {
  const actor = c.get('actor');
  requireStaff(actor);
  const input = z
    .object({
      subject: z.string().trim().min(3).max(200),
      category: z.string().min(1).max(80),
    })
    .parse(await c.req.json());
  const result = await transaction(async (db) => {
    const item = await conversationFor(db, c.req.param('id'), actor, true);
    if (item.ticket_id) {
      return { id: item.ticket_id };
    }
    if (item.state === 'closed') {
      throw new HTTPException(409, { message: 'Conversation is closed' });
    }
    const transcript = await rows<{ author_name: string; body: string }>(
      db,
      'SELECT author_name,body FROM support.conversation_messages WHERE conversation_id=$1 ORDER BY id',
      [item.id],
    );
    const requester: Actor = {
      id: item.requester_id,
      tenantId: item.tenant_id,
      name: item.requester_name,
      email: item.requester_email,
      staffRole: null,
    };
    const ticket = await createTicket(db, requester, {
      subject: input.subject,
      category: input.category,
      priority: 'normal',
      reference: '',
      attachments: [],
      description:
        transcript
          .map((message) => `${message.author_name}: ${message.body}`)
          .join('\n\n')
          .slice(0, 20000) || 'Conversation converted to a support ticket.',
    });
    await db.query(
      "UPDATE support.conversations SET state='converted',ticket_id=$2,updated_at=now() WHERE id=$1",
      [item.id, ticket.id],
    );
    await audit(db, actor, 'chat_converted', item.id, { ticketId: ticket.id });
    return { id: ticket.id };
  }, actor);
  return c.json({ data: result });
});
