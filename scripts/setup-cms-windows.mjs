import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseEnv } from 'node:util';
import { Pool } from 'pg';
import { z } from 'zod';

const root = fileURLToPath(new URL('../', import.meta.url));
const filename = path.join(root, 'apps/back-end/support/.env');
const databaseName = 'hex_cms_local';
const ownerRole = 'hex_cms_local_owner';
const appRole = 'hex_cms_local_app';
const secrets = [];
const opened = [];
const redact = (value) =>
  secrets
    .filter(Boolean)
    .reduce(
      (text, secret) => text.replaceAll(secret, '[redacted]'),
      String(value),
    );
const sqlLiteral = (value) => `'${value.replaceAll("'", "''")}'`;
const connect = async (url) => {
  const pool = new Pool({
    connectionString: url,
    max: 1,
    connectionTimeoutMillis: 8000,
  });
  opened.push(pool);
  await pool.query('SELECT 1');
  return pool;
};
function localUrl(role, password, database = databaseName) {
  const url = new URL(`postgresql://127.0.0.1:5432/${database}`);
  url.username = role;
  url.password = password;
  return url.href;
}
function validateSavedUrl(value, role) {
  const url = new URL(value);
  if (
    url.protocol !== 'postgresql:' ||
    url.hostname !== '127.0.0.1' ||
    url.port !== '5432' ||
    url.pathname !== `/${databaseName}` ||
    decodeURIComponent(url.username) !== role ||
    !url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'Existing backend configuration uses a different database. It has been preserved; this setup only manages hex_cms_local on localhost:5432.',
    );
  }
  return decodeURIComponent(url.password);
}
try {
  const postgresPassword = process.env.HEX_SETUP_POSTGRES_PASSWORD;
  if (!postgresPassword)
    throw new Error(
      'Run scripts/setup-cms-windows.ps1 to enter the PostgreSQL password privately.',
    );
  secrets.push(postgresPassword);
  const email = z
    .email()
    .parse(process.env.HEX_SETUP_ADMIN_EMAIL)
    .toLowerCase();
  const accountPassword = z
    .string()
    .min(14)
    .max(128)
    .regex(/[A-Z]/)
    .regex(/[a-z]/)
    .regex(/[0-9]/)
    .regex(/[^a-zA-Z0-9]/)
    .safeParse(process.env.SUPPORT_ADMIN_PASSWORD);
  if (!accountPassword.success)
    throw new Error(
      'The CMS password needs 14-128 characters, including uppercase, lowercase, a number and a symbol.',
    );
  secrets.push(accountPassword.data);
  const original = existsSync(filename) ? readFileSync(filename, 'utf8') : '';
  const saved = parseEnv(original);
  if (original && (!saved.DATABASE_URL || !saved.MIGRATION_DATABASE_URL))
    throw new Error(
      'An existing backend .env is present without the expected local connection pair. It has been preserved.',
    );
  const appPassword = saved.DATABASE_URL
    ? validateSavedUrl(saved.DATABASE_URL, appRole)
    : randomBytes(32).toString('hex');
  const ownerPassword = saved.MIGRATION_DATABASE_URL
    ? validateSavedUrl(saved.MIGRATION_DATABASE_URL, ownerRole)
    : randomBytes(32).toString('hex');
  secrets.push(appPassword, ownerPassword);
  const admin = await connect(
    localUrl('postgres', postgresPassword, 'postgres'),
  );
  const { rows: databases } = await admin.query(
    'SELECT pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname=$1',
    [databaseName],
  );
  const { rows: roles } = await admin.query(
    'SELECT rolname,rolsuper,rolcreaterole,rolcreatedb,rolreplication,rolbypassrls FROM pg_roles WHERE rolname=ANY($1::text[])',
    [[ownerRole, appRole]],
  );
  if ((databases.length || roles.length) && !original)
    throw new Error(
      'The local CMS database or roles already exist without this project configuration. Refusing to adopt or overwrite them.',
    );
  if (databases.length && databases[0].owner !== ownerRole)
    throw new Error(
      'Existing database ownership differs from the expected local CMS owner. Nothing was overwritten.',
    );
  if (
    roles.some(
      (role) =>
        role.rolsuper ||
        role.rolcreaterole ||
        role.rolcreatedb ||
        role.rolreplication ||
        role.rolbypassrls,
    )
  )
    throw new Error(
      'Existing local CMS role privileges are unexpected. Nothing was overwritten.',
    );
  // Prove ownership of any saved roles before resuming a partial setup.
  for (const role of roles)
    await connect(
      localUrl(
        role.rolname,
        role.rolname === ownerRole ? ownerPassword : appPassword,
        'postgres',
      ),
    );
  const settings = {
    DATABASE_URL: localUrl(appRole, appPassword),
    MIGRATION_DATABASE_URL: localUrl(ownerRole, ownerPassword),
    AUTH_DATABASE_URL: '',
    AUTH_SECRET: saved.AUTH_SECRET || randomBytes(48).toString('hex'),
    AUTH_STAFF_TENANT: 'hex-support',
    AUTH_CUSTOMER_TENANTS: 'hex-support',
    APP_URL: 'http://127.0.0.1:3210',
    PORT: '4180',
    BACKGROUND_JOBS_ENABLED: 'false',
  };
  secrets.push(
    settings.DATABASE_URL,
    settings.MIGRATION_DATABASE_URL,
    settings.AUTH_SECRET,
  );
  let contents = original;
  for (const [key, value] of Object.entries(settings)) {
    const pattern = new RegExp(`^${key}=.*$`, 'gm');
    contents = pattern.test(contents)
      ? contents.replace(pattern, () => `${key}=${value}`)
      : `${contents.trimEnd()}\n${key}=${value}\n`;
  }
  // Retain generated credentials before creating roles, so interrupted setup can resume.
  writeFileSync(filename, contents.trimStart(), { mode: 0o600 });
  for (const [role, password] of [
    [ownerRole, ownerPassword],
    [appRole, appPassword],
  ]) {
    if (!roles.some((existing) => existing.rolname === role))
      await admin.query(
        `CREATE ROLE ${role} LOGIN PASSWORD ${sqlLiteral(password)} NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`,
      );
  }
  if (!databases.length)
    await admin.query(`CREATE DATABASE ${databaseName} OWNER ${ownerRole}`);
  await admin.query(
    `REVOKE ALL ON DATABASE ${databaseName} FROM PUBLIC; GRANT CONNECT ON DATABASE ${databaseName} TO ${appRole}`,
  );
  const owner = await connect(settings.MIGRATION_DATABASE_URL);
  await owner.query('REVOKE CREATE ON SCHEMA public FROM PUBLIC');
  const run = (script, args = []) => {
    const result = spawnSync(
      process.execPath,
      ['--import', 'tsx', path.join(root, `scripts/${script}.ts`), ...args],
      {
        cwd: root,
        encoding: 'utf8',
        input: '',
        env: {
          ...process.env,
          ...saved,
          ...settings,
          DATABASE_URL: settings.MIGRATION_DATABASE_URL,
          AUTH_DATABASE_URL: settings.MIGRATION_DATABASE_URL,
          SUPPORT_ADMIN_PASSWORD: accountPassword.data,
        },
      },
    );
    if (result.status !== 0)
      throw new Error(
        redact(result.stderr || result.error?.message || `${script} failed`),
      );
    if (result.stdout.trim()) console.log(redact(result.stdout.trim()));
  };
  const iam = await owner.query("SELECT to_regnamespace('iam') AS schema");
  if (!iam.rows[0].schema) run('database', ['iam']);
  run('database', ['apply']);
  for (const schema of ['iam', 'support'])
    await owner.query(`
    GRANT USAGE ON SCHEMA ${schema} TO ${appRole};
    GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA ${schema} TO ${appRole};
    GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA ${schema} TO ${appRole};
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA ${schema} TO ${appRole};
    ALTER DEFAULT PRIVILEGES IN SCHEMA ${schema} GRANT SELECT,INSERT,UPDATE,DELETE ON TABLES TO ${appRole};
    ALTER DEFAULT PRIVILEGES IN SCHEMA ${schema} GRANT USAGE,SELECT ON SEQUENCES TO ${appRole};
    ALTER DEFAULT PRIVILEGES IN SCHEMA ${schema} GRANT EXECUTE ON FUNCTIONS TO ${appRole};
  `);
  await owner.query(
    `REVOKE INSERT,UPDATE,DELETE ON support.schema_versions FROM ${appRole}`,
  );
  const existing = await owner.query(
    "SELECT user_type FROM iam.users WHERE tenant_id='hex-support' AND lower(email)=$1",
    [email],
  );
  if (!existing.rows.length)
    run('provision', [email, 'CMS Admin', 'hex-support', 'admin']);
  else if (!existing.rows[0].user_type.includes('admin'))
    throw new Error(
      'This email belongs to a non-admin account. Choose a different email; the existing account has been preserved.',
    );
  else
    console.log(
      'Existing admin account preserved; continue using its current password.',
    );
  run('staff', [email, 'admin']);
  const app = await connect(settings.DATABASE_URL);
  await app.query('SELECT id FROM support.cms_documents LIMIT 1');
  console.log('\nLocal CMS database and admin account are ready.');
  console.log('Start the backend: npx.cmd pnpm@10.20.0 dev:api');
  console.log(
    'Keep your website preview running, then open http://127.0.0.1:3210/internal/sign-in',
  );
} catch (error) {
  console.error(
    `Setup stopped: ${redact(error instanceof Error ? error.message : error)}`,
  );
  process.exitCode = 1;
} finally {
  await Promise.allSettled(opened.map((pool) => pool.end()));
}
