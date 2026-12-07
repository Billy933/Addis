import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { hashPassword } from '@mesob/auth-hono/lib/crypto';
import { Pool } from 'pg';
import { z } from 'zod';
import { readProvisionPassword } from './provision-password';

const [emailInput, name, tenantInput, typeInput] = process.argv.slice(2);
if (!emailInput || !name) {
  throw new Error(
    'Usage: pnpm db:provision email "Full name" [tenant] [user|admin]. Admin password uses SUPPORT_ADMIN_PASSWORD when set; otherwise password is read from stdin without echo.',
  );
}
const email = z.email().parse(emailInput).toLowerCase();
const tenant = z
  .string()
  .regex(/^[a-zA-Z0-9-]{1,30}$/)
  .parse(tenantInput || 'hex-support');
const type = z.enum(['user', 'admin']).parse(typeInput || 'user');
async function passwordFromInput() {
  if (!process.stdin.isTTY) {
    let result = '';
    for await (const chunk of process.stdin) {
      result += chunk;
    }
    return result.trim();
  }
  process.stdout.write('Initial password (at least 14 characters, hidden): ');
  const muted = new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
  const input = createInterface({
    input: process.stdin,
    output: muted,
    terminal: true,
  });
  const password = await new Promise<string>((resolve) =>
    input.question('', resolve),
  );
  input.close();
  process.stdout.write('\n');
  return password;
}
const password = await readProvisionPassword(type, passwordFromInput);
const pool = new Pool({
  connectionString:
    process.env.AUTH_DATABASE_URL ||
    process.env.MIGRATION_DATABASE_URL ||
    process.env.DATABASE_URL,
});
const db = await pool.connect();
try {
  await db.query('BEGIN');
  await db.query("SELECT set_config('hex.current_tenant',$1,true)", [tenant]);
  await db.query(
    'INSERT INTO iam.tenants(id,name) VALUES($1,$2) ON CONFLICT(id) DO NOTHING',
    [tenant, JSON.stringify({ en: tenant })],
  );
  const result = await db.query(
    'INSERT INTO iam.users(tenant_id,full_name,email,normalized_email,handle,user_type,email_verified) VALUES($1,$2,$3,$3,$4,$5,false) RETURNING id',
    [
      tenant,
      name,
      email,
      `${email.split('@')[0]}-${Math.random().toString(36).slice(2, 8)}`,
      [type],
    ],
  );
  await db.query(
    "INSERT INTO iam.accounts(tenant_id,user_id,provider,provider_account_id,password,password_last_changed_at) VALUES($1,$2,'credentials',$3,$4,now())",
    [tenant, result.rows[0].id, email, await hashPassword(password)],
  );
  await db.query('COMMIT');
  console.log(
    `Created ${type} account ${email} in ${tenant}. Staff access requires db:staff.`,
  );
} catch (error) {
  await db.query('ROLLBACK');
  throw error;
} finally {
  db.release();
  await pool.end();
}
