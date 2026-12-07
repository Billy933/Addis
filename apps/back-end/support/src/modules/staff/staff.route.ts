import { settingsSchema, staffRoles } from '@hex-support/contracts';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { audit, pool, rows, transaction } from '../../db/client';
import { requireStaff } from '../../middleware/auth';
import type { AppEnv } from '../../types/context';
import { settingsFor } from '../tickets/tickets.service';

export const staff = new Hono<AppEnv>();

staff.use('*', async (c, next) => {
  requireStaff(c.get('actor'), ['agent', 'manager', 'editor', 'admin']);
  await next();
});

staff.get('/members', async (c) =>
  c.json({
    data: await rows(
      pool,
      'SELECT user_id,tenant_id,full_name,role,active,available_until FROM support.staff_members ORDER BY full_name',
    ),
  }),
);

staff.post('/presence', async (c) => {
  const actor = c.get('actor');
  requireStaff(actor);
  const { available } = z
    .object({ available: z.boolean() })
    .parse(await c.req.json());
  await pool.query(
    "UPDATE support.staff_members SET available_until=CASE WHEN $3 THEN now()+interval '90 seconds' ELSE NULL END WHERE user_id=$1 AND tenant_id=$2",
    [actor.id, actor.tenantId, available],
  );
  return c.json({ data: { ok: true } });
});

staff.put('/members/:id', async (c) => {
  const actor = c.get('actor');
  requireStaff(actor, ['admin']);
  const id = z.uuid().parse(c.req.param('id'));
  const input = z
    .object({
      tenantId: z.string().min(1).max(30),
      role: z.enum(staffRoles),
      active: z.boolean(),
    })
    .parse(await c.req.json());
  await transaction(async (db) => {
    await db.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('support-staff-admin',0))",
    );
    const [current] = await rows<{ role: string; active: boolean }>(
      db,
      'SELECT role,active FROM support.staff_members WHERE user_id=$1 AND tenant_id=$2 FOR UPDATE',
      [id, input.tenantId],
    );
    if (!current) {
      throw new HTTPException(404, {
        message:
          'Staff member not found. Provision an IAM account and grant support membership with db:staff first.',
      });
    }
    if (
      current.role === 'admin' &&
      current.active &&
      (!input.active || input.role !== 'admin')
    ) {
      const [count] = await rows<{ total: number }>(
        db,
        "SELECT count(*)::int AS total FROM support.staff_members WHERE role='admin' AND active",
      );
      if (count.total <= 1) {
        throw new HTTPException(409, {
          message: 'At least one active support admin is required',
        });
      }
    }
    await db.query(
      'UPDATE support.staff_members SET role=$3,active=$4,available_until=NULL WHERE user_id=$1 AND tenant_id=$2',
      [id, input.tenantId, input.role, input.active],
    );
    await audit(db, actor, 'staff_updated', id, input);
  }, actor);
  return c.json({ data: { ok: true } });
});

staff.get('/settings', async (c) => {
  requireStaff(c.get('actor'), ['manager', 'admin']);
  const [result] = await rows(
    pool,
    'SELECT value,version FROM support.settings WHERE id=true',
  );
  return c.json({ data: result });
});

staff.put('/settings', async (c) => {
  const actor = c.get('actor');
  requireStaff(actor, ['admin']);
  const input = z
    .object({ value: settingsSchema, version: z.number().int().nonnegative() })
    .parse(await c.req.json());
  await transaction(async (db) => {
    const result = await db.query(
      'UPDATE support.settings SET value=$1,version=version+1 WHERE id=true AND version=$2',
      [JSON.stringify(input.value), input.version],
    );
    if (!result.rowCount) {
      throw new HTTPException(409, {
        message: 'Settings changed. Refresh before saving.',
      });
    }
    await audit(db, actor, 'settings_updated', 'global', input.value);
  }, actor);
  return c.json({ data: { ok: true } });
});

staff.get('/overview', async (c) => {
  const actor = c.get('actor');
  requireStaff(actor);
  return c.json({
    data: await transaction(async (db) => {
      const [totals] = await rows(
        db,
        `SELECT count(*) FILTER(WHERE status NOT IN ('resolved','closed'))::int AS active,count(*) FILTER(WHERE assignee_id IS NULL AND status NOT IN ('resolved','closed'))::int AS unassigned,count(*) FILTER(WHERE assignee_id=$1 AND status NOT IN ('resolved','closed'))::int AS mine,count(*) FILTER(WHERE first_response_at IS NULL AND first_response_due<now() AND status NOT IN ('resolved','closed'))::int AS response_overdue,count(*) FILTER(WHERE resolution_due<now() AND paused_at IS NULL AND status NOT IN ('resolved','closed'))::int AS resolution_overdue FROM support.tickets`,
        [actor.id],
      );
      const workload = await rows(
        db,
        "SELECT COALESCE(s.full_name,'Unassigned') AS agent,count(*)::int AS tickets FROM support.tickets t LEFT JOIN support.staff_members s ON s.user_id=t.assignee_id AND s.tenant_id=t.assignee_tenant WHERE t.status NOT IN ('resolved','closed') GROUP BY s.full_name ORDER BY tickets DESC",
      );
      return { totals, workload };
    }, actor),
  });
});

staff.get('/reports', async (c) => {
  const actor = c.get('actor');
  requireStaff(actor, ['manager', 'admin']);
  return c.json({
    data: await transaction(async (db) => {
      const [metrics] = await rows(
        db,
        `SELECT count(*)::int AS created,count(*) FILTER(WHERE resolved_at IS NOT NULL)::int AS resolved,round(avg(extract(epoch FROM (first_response_at-created_at))/60)::numeric,1) AS average_first_response_minutes,round(avg(extract(epoch FROM (resolved_at-created_at))/60)::numeric,1) AS average_resolution_minutes FROM support.tickets WHERE created_at>now()-interval '30 days'`,
      );
      const breaches = await rows(
        db,
        "SELECT kind,count(*)::int AS total FROM support.sla_breaches WHERE created_at>now()-interval '30 days' GROUP BY kind",
      );
      return {
        metrics,
        breaches,
        window:
          'Last 30 days. Averages are elapsed calendar minutes; SLA deadlines use the configured business calendar.',
      };
    }, actor),
  });
});

staff.get('/audit', async (c) => {
  requireStaff(c.get('actor'), ['admin']);
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .default(1)
    .parse(c.req.query('page'));
  return c.json({
    data: await rows(
      pool,
      'SELECT id,actor_id,tenant_id,action,entity_id,data,created_at FROM support.audit_events ORDER BY id DESC LIMIT 50 OFFSET $1',
      [(page - 1) * 50],
    ),
  });
});

staff.get('/notifications', async (c) => {
  requireStaff(c.get('actor'), ['manager', 'admin']);
  return c.json({
    data: await rows(
      pool,
      'SELECT id,kind,attempts,available_at,sent_at,failed_at,last_error,provider_id,created_at FROM support.notification_outbox ORDER BY created_at DESC LIMIT 100',
    ),
  });
});

staff.post('/notifications/:id/retry', async (c) => {
  const actor = c.get('actor');
  requireStaff(actor, ['manager', 'admin']);
  const id = z.uuid().parse(c.req.param('id'));
  await transaction(async (db) => {
    const result = await db.query(
      'UPDATE support.notification_outbox SET failed_at=NULL,attempts=0,available_at=now(),last_error=NULL WHERE id=$1 AND failed_at IS NOT NULL',
      [id],
    );
    if (!result.rowCount) {
      throw new HTTPException(409, {
        message: 'Only failed jobs can be retried',
      });
    }
    await audit(db, actor, 'notification_retry', id);
  }, actor);
  return c.json({ data: { ok: true } });
});

staff.get('/calendar', async (c) => c.json({ data: await settingsFor(pool) }));
