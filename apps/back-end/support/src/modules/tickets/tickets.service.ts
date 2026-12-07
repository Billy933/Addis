import {
  type Actor,
  canReadTicket,
  type PublicTicketInput,
  type Settings,
  settingsSchema,
  type statuses,
  type ticketSchema,
} from '@hex-support/contracts';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { notify, type Queryable, rows } from '../../db/client';
import { businessDeadline, businessMinutesBetween } from './sla.service';

export type TicketRow = {
  id: string;
  reference: string;
  tenant_id: string;
  requester_id: string;
  requester_name: string;
  requester_email: string | null;
  submitted_via: 'account' | 'public';
  company_name: string;
  company_tin: string;
  company_address: string;
  contact_phone: string;
  subject: string;
  category: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: (typeof statuses)[number];
  version: number;
  first_response_at: Date | null;
  first_response_due: Date;
  resolution_due: Date;
  paused_at: Date | null;
  resolution_remaining_minutes: number | null;
  resolved_at: Date | null;
  created_at: Date;
  updated_at: Date;
  assignee_id: string | null;
};

export async function resumedDeadline(db: Queryable, ticket: TicketRow) {
  if (ticket.paused_at || ticket.status === 'resolved') {
    const settings = await settingsFor(db);
    const remaining =
      ticket.status === 'resolved'
        ? settings.resolutionMinutes[ticket.priority]
        : (ticket.resolution_remaining_minutes ??
          businessMinutesBetween(
            new Date(ticket.paused_at as Date),
            new Date(ticket.resolution_due),
            settings,
          ));
    return remaining > 0
      ? businessDeadline(new Date(), remaining, settings)
      : new Date(Date.now() - 1);
  }
  return ticket.resolution_due;
}

export async function ticketFor(
  db: Queryable,
  id: string,
  actor: Actor,
  lock = false,
) {
  z.uuid().parse(id);
  const [ticket] = await rows<TicketRow>(
    db,
    `SELECT * FROM support.tickets WHERE id=$1 ${lock ? 'FOR UPDATE' : ''}`,
    [id],
  );
  if (!ticket || !canReadTicket(actor, ticket)) {
    throw new HTTPException(404, { message: 'Ticket not found' });
  }
  return ticket;
}

export async function attachFiles(
  db: Queryable,
  ids: string[],
  actor: Actor,
  ticketId: string,
  messageId: string,
) {
  if (!ids.length) {
    return;
  }
  const attached = await rows(
    db,
    `UPDATE support.attachments SET ticket_id=$1,message_id=$2 WHERE id=ANY($3::uuid[]) AND owner_id=$4 AND tenant_id=$5 AND state='clean' AND ticket_id IS NULL AND article_id IS NULL RETURNING id`,
    [ticketId, messageId, ids, actor.id, actor.tenantId],
  );
  if (attached.length !== ids.length) {
    throw new HTTPException(409, {
      message: 'Attachments must belong to you, pass scanning, and be unused',
    });
  }
}

export async function ticketEvent(
  db: Queryable,
  actor: Actor,
  id: string,
  kind: string,
  data: unknown = {},
) {
  await db.query(
    'INSERT INTO support.ticket_events(ticket_id,actor_id,actor_name,kind,data) VALUES($1,$2,$3,$4,$5)',
    [id, actor.id, actor.name, kind, JSON.stringify(data)],
  );
}

export async function settingsFor(db: Queryable): Promise<Settings> {
  const [result] = await rows<{ value: unknown }>(
    db,
    'SELECT value FROM support.settings WHERE id=true',
  );
  return settingsSchema.parse(result.value);
}

export async function createTicket(
  db: Queryable,
  actor: Actor,
  input: z.infer<typeof ticketSchema>,
  company?: Pick<
    PublicTicketInput,
    'companyName' | 'companyTin' | 'companyAddress' | 'contactPhone'
  >,
) {
  const settings = await settingsFor(db);
  const now = new Date();
  const [ticket] = await rows<TicketRow>(
    db,
    `INSERT INTO support.tickets(tenant_id,requester_id,requester_name,requester_email,subject,category,priority,affected_reference,first_response_due,resolution_due,submitted_via,company_name,company_tin,company_address,contact_phone) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
    [
      actor.tenantId,
      actor.id,
      actor.name,
      actor.email,
      input.subject,
      input.category,
      input.priority,
      input.reference,
      businessDeadline(
        now,
        settings.firstResponseMinutes[input.priority],
        settings,
      ),
      businessDeadline(
        now,
        settings.resolutionMinutes[input.priority],
        settings,
      ),
      company ? 'public' : 'account',
      company?.companyName ?? '',
      company?.companyTin ?? '',
      company?.companyAddress ?? '',
      company?.contactPhone ?? '',
    ],
  );
  const [message] = await rows<{ id: string }>(
    db,
    'INSERT INTO support.ticket_messages(ticket_id,author_id,author_name,body) VALUES($1,$2,$3,$4) RETURNING id',
    [ticket.id, actor.id, actor.name, input.description],
  );
  await attachFiles(db, input.attachments, actor, ticket.id, message.id);
  await ticketEvent(db, actor, ticket.id, 'created');
  if (actor.email) {
    await notify(db, 'ticket_created', {
      to: actor.email,
      reference: ticket.reference,
      ticketId: ticket.id,
    });
  }
  return ticket;
}
