import type { Actor } from '@hex-support/contracts';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolClient, type QueryResultRow } from 'pg';
import { env } from '../config/env';

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 12,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  statement_timeout: 15000,
});

pool.on('error', (error) =>
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'database_pool',
      message: error.message,
    }),
  ),
);

export const database = drizzle(pool);

export type Queryable = Pick<PoolClient, 'query'>;

export async function rows<T extends QueryResultRow = Record<string, unknown>>(
  db: Queryable,
  text: string,
  values: unknown[] = [],
): Promise<T[]> {
  return (await db.query<T>(text, values)).rows;
}

export async function transaction<T>(
  fn: (db: PoolClient) => Promise<T>,
  actor?: Actor,
  worker = false,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      "SELECT set_config('support.actor',$1,true),set_config('support.tenant',$2,true),set_config('support.staff_mode',$3,true),set_config('support.worker',$4,true)",
      [
        actor?.id ?? '',
        actor?.tenantId ?? '',
        actor?.staffRole ? 'true' : 'false',
        worker ? 'true' : 'false',
      ],
    );
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function audit(
  db: Queryable,
  actor: Actor,
  action: string,
  entityId: string,
  data: unknown = {},
) {
  await db.query(
    'INSERT INTO support.audit_events(actor_id,tenant_id,action,entity_id,data) VALUES($1,$2,$3,$4,$5)',
    [actor.id, actor.tenantId, action, entityId, JSON.stringify(data)],
  );
}

export async function notify(db: Queryable, kind: string, payload: unknown) {
  await db.query(
    'INSERT INTO support.notification_outbox(kind,payload) VALUES($1,$2)',
    [kind, JSON.stringify(payload)],
  );
}
