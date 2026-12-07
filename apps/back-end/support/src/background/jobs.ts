import { createHash, randomUUID } from 'node:crypto';
import { Resend } from 'resend';
import { env } from '../config/env';
import { notify, pool, rows, transaction } from '../db/client';
import { notificationMessage } from '../lib/notification-message';
import {
  deleteObject,
  inspectObject,
  readObject,
  storeClean,
} from '../lib/storage';
import { settingsFor } from '../modules/tickets/tickets.service';

type Job = {
  id: string;
  kind: string;
  payload: Record<string, string>;
  attempts: number;
  lease_id: string;
  created_at: Date;
};

class TimedResend extends Resend {
  override fetchRequest<T>(path: string, options = {}) {
    return super.fetchRequest<T>(path, {
      ...options,
      signal: AbortSignal.timeout(15000),
    });
  }
}

function expectedFile(bytes: Uint8Array, type: string) {
  const buffer = Buffer.from(bytes);
  if (type === 'application/pdf') {
    return buffer.subarray(0, 5).toString() === '%PDF-';
  }
  if (type === 'image/png') {
    return buffer
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (type === 'image/jpeg') {
    return buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  }
  return type === 'text/plain' && !buffer.includes(0);
}

async function scanAttachment(job: Job) {
  if (!env.SCAN_URL || !env.S3_BUCKET) {
    throw new Error('Attachment scanning is not configured');
  }
  const item = await transaction(
    async (db) =>
      (
        await rows<{
          id: string;
          storage_key: string;
          size: number;
          content_type: string;
          state: string;
        }>(
          db,
          'SELECT id,storage_key,size,content_type,state FROM support.attachments WHERE id=$1',
          [job.payload.id],
        )
      )[0],
    undefined,
    true,
  );
  if (item?.state !== 'pending_scan') {
    return;
  }
  const metadata = await inspectObject(item.storage_key);
  let clean = false;
  let bytes: Uint8Array | undefined;
  if (metadata.ContentLength === item.size && item.size <= 10 * 1024 * 1024) {
    const object = await readObject(item.storage_key);
    bytes = await object.Body?.transformToByteArray();
    if (
      bytes &&
      bytes.length === item.size &&
      expectedFile(bytes, item.content_type)
    ) {
      const result = await fetch(env.SCAN_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/octet-stream',
          ...(env.SCAN_TOKEN
            ? { authorization: `Bearer ${env.SCAN_TOKEN}` }
            : {}),
        },
        body: Buffer.from(bytes),
        signal: AbortSignal.timeout(30000),
      });
      if (!result.ok) {
        throw new Error(`Scanner returned ${result.status}`);
      }
      const verdict = (await result.json()) as { clean?: boolean };
      if (typeof verdict.clean !== 'boolean') {
        throw new Error('Scanner returned no explicit verdict');
      }
      clean = verdict.clean;
    }
  }
  const cleanKey = `clean/${item.id}/${bytes ? createHash('sha256').update(bytes).digest('hex') : 'rejected'}`;
  if (clean && bytes) {
    await storeClean(cleanKey, bytes, item.content_type);
  }
  await transaction(
    async (db) => {
      await db.query(
        "UPDATE support.attachments SET state=$2,storage_key=CASE WHEN $2='clean' THEN $3 ELSE storage_key END WHERE id=$1 AND state='pending_scan'",
        [item.id, clean ? 'clean' : 'rejected', cleanKey],
      );
    },
    undefined,
    true,
  );
  await deleteObject(item.storage_key);
}

async function sendNotification(job: Job) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    throw new Error('Configure RESEND_API_KEY and EMAIL_FROM');
  }
  const payload = job.payload;
  if (!payload.to) {
    throw new Error('Notification recipient missing');
  }
  const { text, subject } = notificationMessage(job.kind, payload, env.APP_URL);
  const result = await new TimedResend(env.RESEND_API_KEY).emails.send(
    { from: env.EMAIL_FROM, to: payload.to, subject, text },
    { idempotencyKey: job.id },
  );
  if (result.error) {
    throw new Error(`Email provider: ${result.error.name}`);
  }
  return result.data?.id || null;
}

export async function processOutbox() {
  const lease = randomUUID();
  const jobs = await rows<Job>(
    pool,
    `WITH candidate AS (SELECT id FROM support.notification_outbox WHERE sent_at IS NULL AND failed_at IS NULL AND available_at<=now() AND (locked_until IS NULL OR locked_until<now()) ORDER BY available_at LIMIT 5 FOR UPDATE SKIP LOCKED) UPDATE support.notification_outbox n SET locked_until=now()+interval '120 seconds',lease_id=$1,attempts=attempts+1 FROM candidate WHERE n.id=candidate.id RETURNING n.id,n.kind,n.payload,n.attempts,n.lease_id,n.created_at`,
    [lease],
  );
  await Promise.all(
    jobs.map(async (job) => {
      if (
        job.kind === 'verification' &&
        Date.now() - new Date(job.created_at).getTime() > 300000
      ) {
        await pool.query(
          "UPDATE support.notification_outbox SET failed_at=now(),last_error='Verification code expired',locked_until=NULL,lease_id=NULL,payload='{}' WHERE id=$1 AND lease_id=$2",
          [job.id, job.lease_id],
        );
        return;
      }
      try {
        let providerId: string | null = null;
        if (job.kind === 'scan_attachment') {
          await scanAttachment(job);
        } else {
          providerId = await sendNotification(job);
        }
        await pool.query(
          "UPDATE support.notification_outbox SET sent_at=now(),locked_until=NULL,lease_id=NULL,last_error=NULL,provider_id=$3,payload=CASE WHEN kind='verification' THEN '{}'::jsonb ELSE payload END WHERE id=$1 AND lease_id=$2",
          [job.id, job.lease_id, providerId],
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Job failed';
        await pool.query(
          "UPDATE support.notification_outbox SET locked_until=NULL,lease_id=NULL,last_error=$3,available_at=now()+($4::int*interval '1 second'),failed_at=CASE WHEN attempts>=8 THEN now() ELSE NULL END WHERE id=$1 AND lease_id=$2",
          [
            job.id,
            job.lease_id,
            message.slice(0, 300),
            Math.min(3600, 15 * 2 ** job.attempts),
          ],
        );
        console.error(
          JSON.stringify({
            event: 'job_failed',
            id: job.id,
            kind: job.kind,
            message,
          }),
        );
      }
    }),
  );
}

export async function maintenance() {
  await transaction(
    async (db) => {
      if (
        !(
          await rows<{ locked: boolean }>(
            db,
            "SELECT pg_try_advisory_xact_lock(hashtextextended('support-maintenance',0)) AS locked",
          )
        )[0].locked
      ) {
        return;
      }
      const settings = await settingsFor(db);
      const breaches = await rows<{ ticket_id: string; kind: string }>(
        db,
        `INSERT INTO support.sla_breaches(ticket_id,kind)
      SELECT id,'first response' FROM support.tickets WHERE first_response_at IS NULL AND first_response_due<now() AND status NOT IN ('resolved','closed')
      UNION ALL SELECT id,'resolution' FROM support.tickets WHERE resolution_due<now() AND paused_at IS NULL AND status NOT IN ('resolved','closed') ON CONFLICT DO NOTHING RETURNING ticket_id,kind`,
      );
      const managers = await rows<{ email: string }>(
        db,
        "SELECT email FROM support.staff_members WHERE active AND role IN ('manager','admin') AND email IS NOT NULL",
      );
      for (const breach of breaches) {
        const [ticket] = await rows<{ reference: string }>(
          db,
          'SELECT reference FROM support.tickets WHERE id=$1',
          [breach.ticket_id],
        );
        for (const manager of managers) {
          await notify(db, 'sla_breach', {
            to: manager.email,
            reference: ticket.reference,
            kind: breach.kind,
            ticketId: breach.ticket_id,
          });
        }
      }
      const closed = await rows<{ id: string }>(
        db,
        "UPDATE support.tickets SET status='closed',version=version+1,updated_at=now() WHERE status='resolved' AND resolved_at<now()-($1::int*interval '1 day') RETURNING id",
        [settings.autoCloseDays],
      );
      for (const ticket of closed) {
        await db.query(
          "INSERT INTO support.ticket_events(ticket_id,actor_name,kind,data) VALUES($1,'System','status_changed','{\"status\":\"closed\"}')",
          [ticket.id],
        );
      }
      await db.query(
        "DELETE FROM support.rate_limits WHERE expires_at<now()-interval '1 hour'",
      );
      await db.query(
        "DELETE FROM support.health_samples WHERE observed_at<now()-interval '90 days'",
      );
      await db.query(
        "DELETE FROM support.idempotency WHERE created_at<now()-interval '30 days'",
      );
      await db.query(
        "UPDATE support.notification_outbox SET payload='{}' WHERE kind='verification' AND created_at<now()-interval '1 day'",
      );
    },
    undefined,
    true,
  );
}
