import { healthSchema, incidentSchema } from '@hex-support/contracts';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { env } from '../../config/env';
import { audit, pool, rows, transaction } from '../../db/client';
import { requireStaff } from '../../middleware/auth';
import type { AppEnv } from '../../types/context';
import { verifyMonitorSignature } from './status.service';

export const publicStatus = new Hono<AppEnv>();

export const statusAdmin = new Hono<AppEnv>();

statusAdmin.use('/incidents', async (c, next) => {
  requireStaff(c.get('actor'), ['manager', 'admin']);
  await next();
});

statusAdmin.use('/incidents/*', async (c, next) => {
  requireStaff(c.get('actor'), ['manager', 'admin']);
  await next();
});

publicStatus.get('/status', async (c) => {
  const components = await rows(
    pool,
    `SELECT c.id,c.name,c.description,
    CASE WHEN s.observed_at > now()-($1::int*interval '1 second') THEN s.status ELSE 'unknown' END AS status,
    s.observed_at,s.latency_ms,
    COALESCE(h.samples,0)::int AS samples, h.operational_percentage
    FROM support.service_components c LEFT JOIN LATERAL (SELECT status,observed_at,latency_ms FROM support.health_samples WHERE component_id=c.id ORDER BY observed_at DESC LIMIT 1) s ON true
    LEFT JOIN LATERAL (SELECT count(*) AS samples,round(100.0*count(*) FILTER(WHERE status='operational')/NULLIF(count(*),0),2) AS operational_percentage FROM support.health_samples WHERE component_id=c.id AND observed_at>now()-interval '30 days') h ON true WHERE c.active ORDER BY c.name`,
    [env.HEALTH_STALE_SECONDS],
  );
  const history = await rows(
    pool,
    "SELECT component_id,date_trunc('day',observed_at) AS day,count(*)::int AS samples,count(*) FILTER(WHERE status='operational')::int AS operational FROM support.health_samples WHERE observed_at>now()-interval '30 days' GROUP BY component_id,day ORDER BY day",
  );
  return c.json({
    data: {
      components,
      history,
      generatedAt: new Date().toISOString(),
      measurement:
        'Percentage of received checks that were operational in the last 30 days. Missing checks and maintenance are not excluded or counted as successful uptime.',
    },
  });
});

publicStatus.get('/incidents', async (c) =>
  c.json({
    data: await rows(
      pool,
      `SELECT i.id,i.title,i.severity,i.state,i.starts_at,i.ends_at,i.created_at,i.updated_at,
  COALESCE((SELECT json_agg(json_build_object('id',u.id,'state',u.state,'body',u.body,'created_at',u.created_at) ORDER BY u.created_at DESC) FROM support.incident_updates u WHERE u.incident_id=i.id),'[]') AS updates,
  ARRAY(SELECT component_id FROM support.incident_components WHERE incident_id=i.id) AS component_ids
  FROM support.incidents i ORDER BY i.created_at DESC LIMIT 50`,
    ),
  }),
);

publicStatus.post('/monitoring', async (c) => {
  if (!env.MONITORING_SECRET) {
    throw new HTTPException(503, {
      message: 'Monitoring ingestion is not configured',
    });
  }
  const body = await c.req.text();
  if (
    !verifyMonitorSignature(
      body,
      c.req.header('x-monitor-timestamp') || '',
      c.req.header('x-monitor-signature') || '',
      env.MONITORING_SECRET,
    )
  ) {
    throw new HTTPException(401, { message: 'Invalid monitoring signature' });
  }
  const input = healthSchema.parse(JSON.parse(body));
  if (Math.abs(Date.now() - Date.parse(input.observedAt)) > 300000) {
    throw new HTTPException(400, {
      message: 'Observation must be within five minutes of receipt',
    });
  }
  await pool.query(
    'INSERT INTO support.health_samples(id,component_id,status,observed_at,latency_ms) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO NOTHING',
    [
      input.eventId,
      input.componentId,
      input.status,
      input.observedAt,
      input.latencyMs,
    ],
  );
  return c.json({ data: { ok: true } }, 202);
});

statusAdmin.post('/incidents', async (c) => {
  const actor = c.get('actor');
  requireStaff(actor, ['manager', 'admin']);
  const input = incidentSchema.parse(await c.req.json());
  const result = await transaction(async (db) => {
    const [incident] = await rows<{ id: string }>(
      db,
      'INSERT INTO support.incidents(title,severity,state,starts_at,ends_at) VALUES($1,$2,$3,$4,$5) RETURNING id',
      [input.title, input.severity, input.state, input.startsAt, input.endsAt],
    );
    for (const componentId of input.componentIds) {
      await db.query(
        'INSERT INTO support.incident_components(incident_id,component_id) VALUES($1,$2)',
        [incident.id, componentId],
      );
    }
    await db.query(
      'INSERT INTO support.incident_updates(incident_id,author_id,state,body) VALUES($1,$2,$3,$4)',
      [incident.id, actor.id, input.state, input.body],
    );
    await audit(db, actor, 'incident_created', incident.id, input);
    return incident;
  }, actor);
  return c.json({ data: result }, 201);
});

statusAdmin.post('/incidents/:id/updates', async (c) => {
  const actor = c.get('actor');
  requireStaff(actor, ['manager', 'admin']);
  const id = z.uuid().parse(c.req.param('id'));
  const input = z
    .object({
      state: z.enum([
        'investigating',
        'identified',
        'monitoring',
        'resolved',
        'scheduled',
        'in_progress',
      ]),
      body: z.string().trim().min(5).max(10000),
    })
    .parse(await c.req.json());
  await transaction(async (db) => {
    const result = await db.query(
      'UPDATE support.incidents SET state=$2,updated_at=now() WHERE id=$1',
      [id, input.state],
    );
    if (!result.rowCount) {
      throw new HTTPException(404, { message: 'Incident not found' });
    }
    await db.query(
      'INSERT INTO support.incident_updates(incident_id,author_id,state,body) VALUES($1,$2,$3,$4)',
      [id, actor.id, input.state, input.body],
    );
    await audit(db, actor, 'incident_updated', id, input);
  }, actor);
  return c.json({ data: { ok: true } });
});
