import { staffRoles } from '@hex-support/contracts';
import { Pool } from 'pg';
import { z } from 'zod';

const [email, roleInput] = process.argv.slice(2);
z.email().parse(email);
const role = z.enum(staffRoles).parse(roleInput || 'agent');
const tenant = process.env.AUTH_STAFF_TENANT || 'hex-support';
const authPool = new Pool({
  connectionString:
    process.env.AUTH_DATABASE_URL ||
    process.env.MIGRATION_DATABASE_URL ||
    process.env.DATABASE_URL,
});
const supportPool = new Pool({
  connectionString:
    process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL,
});
try {
  const db = await authPool.connect();
  let user: { id: string; full_name: string; email: string } | undefined;
  try {
    await db.query('BEGIN');
    await db.query("SELECT set_config('hex.current_tenant',$1,true)", [tenant]);
    const result = await db.query(
      "SELECT id,full_name,email FROM iam.users WHERE tenant_id=$1 AND lower(email)=lower($2) AND user_type @> ARRAY['admin']::text[]",
      [tenant, email],
    );
    user = result.rows[0];
    await db.query('COMMIT');
  } finally {
    db.release();
  }
  if (!user) {
    throw new Error(
      'An existing admin IAM identity is required. Provision it first, or use the existing Hex admin tenant.',
    );
  }
  await supportPool.query(
    'INSERT INTO support.staff_members(user_id,tenant_id,full_name,email,role) VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id,tenant_id) DO UPDATE SET role=excluded.role,active=true,full_name=excluded.full_name,email=excluded.email',
    [user.id, tenant, user.full_name, user.email, role],
  );
  await supportPool.query(
    "INSERT INTO support.audit_events(action,entity_id,data) VALUES('staff_cli_grant',$1,$2)",
    [user.id, JSON.stringify({ role, tenant })],
  );
  console.log(`Granted support ${role} membership to ${email}.`);
} finally {
  await authPool.end();
  await supportPool.end();
}
