import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmod, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, parseEnv } from 'node:util';
import { Client } from 'pg';

const root = fileURLToPath(new URL('../', import.meta.url));
const { values } = parseArgs({
  options: {
    port: { type: 'string', default: '5432' },
    socket: { type: 'string', default: '/var/run/postgresql' },
    'admin-user': { type: 'string', default: 'postgres' },
    'no-sudo': { type: 'boolean', default: false },
    config: { type: 'string', default: 'apps/back-end/support/.env' },
  },
});
const port = Number(values.port);
const socket = values.socket ?? '/var/run/postgresql';
const adminUser = values['admin-user'] ?? 'postgres';
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('Invalid PostgreSQL port.');
}
if (!path.isAbsolute(socket)) {
  throw new Error(
    'Use an absolute Unix socket directory for the local server.',
  );
}
const filename = path.resolve(
  root,
  values.config ?? 'apps/back-end/support/.env',
);
const secrets: string[] = [];
const sanitize = (message: string) =>
  secrets.reduce(
    (result, secret) => result.replaceAll(secret, '[redacted]'),
    message,
  );

async function readOptional(filename: string) {
  try {
    return await readFile(filename, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return '';
    throw error;
  }
}

function adminQuery(sql: string) {
  const args = [
    '-X',
    '-w',
    '-q',
    '-t',
    '-A',
    '-v',
    'ON_ERROR_STOP=1',
    '-v',
    'VERBOSITY=terse',
    '-h',
    socket,
    '-p',
    String(port),
    '-U',
    adminUser,
    '-d',
    'postgres',
  ];
  const result = spawnSync(
    values['no-sudo'] ? 'psql' : 'sudo',
    values['no-sudo'] ? args : ['-u', adminUser, 'psql', ...args],
    {
      input: sql,
      encoding: 'utf8',
      env: { PATH: process.env.PATH, LANG: 'C.UTF-8' },
    },
  );
  if (result.error || result.status !== 0) {
    throw new Error(
      sanitize(
        result.error?.message ||
          result.stderr ||
          'Local PostgreSQL administration failed.',
      ),
    );
  }
  return result.stdout.trim();
}

async function connect(url: string) {
  const client = new Client({
    connectionString: url,
    connectionTimeoutMillis: 5000,
  });
  await client.connect();
  return client;
}

async function main() {
  const original = await readOptional(filename);
  const config = {
    ...parseEnv(await readOptional(path.join(root, '.env'))),
    ...parseEnv(original),
    ...process.env,
  };
  if (config.NODE_ENV === 'production') {
    throw new Error('db:local is for local development only.');
  }
  if (config.AUTH_DATABASE_URL) {
    throw new Error(
      'Existing separate IAM connection found. Leave it unchanged and configure PostgreSQL manually.',
    );
  }
  const targetUrl = (role: string, password: string) =>
    `postgresql://${role}:${password}@127.0.0.1:${port}/hex_support?sslmode=disable`;
  const existingUrl = (
    key: 'DATABASE_URL' | 'MIGRATION_DATABASE_URL',
    role: string,
  ) => {
    const value = config[key];
    if (!value) return undefined;
    const parsed = new URL(value);
    if (
      parsed.protocol !== 'postgresql:' ||
      parsed.hostname !== '127.0.0.1' ||
      parsed.port !== String(port) ||
      parsed.pathname !== '/hex_support' ||
      decodeURIComponent(parsed.username) !== role ||
      !parsed.password ||
      parsed.search !== '?sslmode=disable'
    ) {
      throw new Error(
        `Existing ${key} points elsewhere. Database settings were left unchanged.`,
      );
    }
    secrets.push(value, decodeURIComponent(parsed.password));
    return value;
  };
  const appUrl = existingUrl('DATABASE_URL', 'hex_support_app');
  const ownerUrl = existingUrl('MIGRATION_DATABASE_URL', 'hex_support_owner');
  if (Boolean(appUrl) !== Boolean(ownerUrl)) {
    throw new Error(
      'Both local application and migration URLs must be present, or both must be empty.',
    );
  }
  if (!values['no-sudo']) {
    console.log(
      'Local PostgreSQL setup needs sudo to create its database and roles.',
    );
    const result = spawnSync('sudo', ['-v'], { stdio: 'inherit' });
    if (result.status !== 0)
      throw new Error(
        'Run pnpm db:local in your own terminal to enter your sudo password.',
      );
  }
  const state = JSON.parse(
    adminQuery(`
    SELECT json_build_object(
      'owner', (SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname='hex_support'),
      'roles', (SELECT COALESCE(json_agg(json_build_object(
        'name', rolname, 'unsafe', rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication OR
          EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid OR m.roleid=r.oid)
      )), '[]'::json) FROM pg_roles r WHERE rolname IN ('hex_support_owner','hex_support_app'))
    );
  `),
  ) as { owner: string | null; roles: { name: string; unsafe: boolean }[] };
  if (!appUrl && (state.owner || state.roles.length)) {
    throw new Error(
      'A database or role with the requested name already exists. Refusing to adopt or modify it.',
    );
  }
  if (
    (state.owner && state.owner !== 'hex_support_owner') ||
    state.roles.some((role) => role.unsafe)
  ) {
    throw new Error(
      'Existing local database ownership or role privileges are unexpected. No database changes were made.',
    );
  }
  // On retries, prove ownership of existing roles before touching database objects.
  for (const role of state.roles) {
    const saved = role.name === 'hex_support_app' ? appUrl : ownerUrl;
    if (!saved) throw new Error('Missing saved local credentials.');
    const url = new URL(saved);
    if (!state.owner) url.pathname = '/postgres';
    const client = await connect(url.href);
    await client.end();
  }
  const appPassword = appUrl
    ? decodeURIComponent(new URL(appUrl).password)
    : randomBytes(32).toString('hex');
  const ownerPassword = ownerUrl
    ? decodeURIComponent(new URL(ownerUrl).password)
    : randomBytes(32).toString('hex');
  secrets.push(appPassword, ownerPassword);
  const updates: Record<string, string> = {
    DATABASE_URL: appUrl || targetUrl('hex_support_app', appPassword),
    MIGRATION_DATABASE_URL:
      ownerUrl || targetUrl('hex_support_owner', ownerPassword),
    AUTH_DATABASE_URL: '',
    AUTH_SECRET: config.AUTH_SECRET || randomBytes(48).toString('hex'),
  };
  secrets.push(updates.DATABASE_URL, updates.MIGRATION_DATABASE_URL);
  let contents =
    original ||
    (await readFile(
      path.join(root, 'apps/back-end/support/.env.example'),
      'utf8',
    ));
  for (const [key, value] of Object.entries(updates)) {
    const pattern = new RegExp(`^${key}=.*$`, 'gm');
    contents = pattern.test(contents)
      ? contents.replace(pattern, () => `${key}=${value}`)
      : `${contents.trimEnd()}\n${key}=${value}\n`;
  }
  // Save private credentials before creating roles, so interrupted setup can resume.
  const temporary = `${filename}.${process.pid}.tmp`;
  await writeFile(temporary, contents, { mode: 0o600, flag: 'wx' });
  await chmod(temporary, 0o600);
  await rename(temporary, filename);
  const literal = (value: string) =>
    `E'${value.replaceAll('\\', '\\\\').replaceAll("'", "''")}'`;
  const roles = [
    ['hex_support_owner', ownerPassword],
    ['hex_support_app', appPassword],
  ].filter(([name]) => !state.roles.some((role) => role.name === name));
  adminQuery(
    "SET password_encryption = 'scram-sha-256';\n" +
      roles
        .map(
          ([name, password]) =>
            `CREATE ROLE ${name} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD ${literal(password)};`,
        )
        .join('\n') +
      (state.owner
        ? ''
        : "\nCREATE DATABASE hex_support OWNER hex_support_owner ENCODING 'UTF8' TEMPLATE template0;"),
  );

  const owner = await connect(updates.MIGRATION_DATABASE_URL);
  try {
    await owner.query(
      'REVOKE ALL ON DATABASE hex_support FROM PUBLIC; GRANT CONNECT ON DATABASE hex_support TO hex_support_app; REVOKE CREATE ON SCHEMA public FROM PUBLIC;',
    );
    const iam = await owner.query("SELECT to_regnamespace('iam') AS schema");
    const run = (script: string, ...args: string[]) => {
      const result = spawnSync(
        process.execPath,
        ['--import', 'tsx', `scripts/${script}.ts`, ...args],
        {
          cwd: root,
          encoding: 'utf8',
          env: { ...config, ...updates },
        },
      );
      if (result.status !== 0)
        throw new Error(
          sanitize(
            result.error?.message || result.stderr || `${script} failed.`,
          ),
        );
      console.log(result.stdout.trim());
    };
    if (!iam.rows[0].schema) run('database', 'iam');
    run('database', 'apply');
    run('seed');
    for (const schema of ['iam', 'support']) {
      await owner.query(`
        GRANT USAGE ON SCHEMA ${schema} TO hex_support_app;
        GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${schema} TO hex_support_app;
        GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA ${schema} TO hex_support_app;
        GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA ${schema} TO hex_support_app;
        ALTER DEFAULT PRIVILEGES IN SCHEMA ${schema} GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO hex_support_app;
        ALTER DEFAULT PRIVILEGES IN SCHEMA ${schema} GRANT USAGE, SELECT ON SEQUENCES TO hex_support_app;
        ALTER DEFAULT PRIVILEGES IN SCHEMA ${schema} GRANT EXECUTE ON FUNCTIONS TO hex_support_app;
      `);
    }
    await owner.query(
      'REVOKE INSERT, UPDATE, DELETE ON support.schema_versions FROM hex_support_app;',
    );
  } finally {
    await owner.end();
  }
  const app = await connect(updates.DATABASE_URL);
  try {
    await app.query('SELECT id FROM support.service_components LIMIT 1');
    await app.query(
      "SELECT set_config('hex.current_tenant','hex-support',false)",
    );
    await app.query('SELECT id FROM iam.users LIMIT 1');
  } finally {
    await app.end();
  }
  console.log(`Local PostgreSQL ready: hex_support on 127.0.0.1:${port}.`);
  console.log(
    `Private credentials saved in ${path.relative(root, filename)}. Existing AUTH_SECRET preserved.`,
  );
  console.log(
    'Next: provision your administrator and customer accounts, then run pnpm dev.',
  );
}

try {
  await main();
} catch (error) {
  console.error(
    sanitize(error instanceof Error ? error.message : String(error)),
  );
  process.exitCode = 1;
}
