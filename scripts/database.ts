import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';

const action = process.argv[2];
if (!['apply', 'iam'].includes(action)) {
  throw new Error('Use db:apply or db:iam');
}
const url =
  action === 'iam'
    ? process.env.AUTH_DATABASE_URL ||
      process.env.MIGRATION_DATABASE_URL ||
      process.env.DATABASE_URL
    : process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
if (!url) {
  throw new Error('Set DATABASE_URL first');
}
const pool = new Pool({ connectionString: url });
const db = await pool.connect();
try {
  await db.query('BEGIN');
  await db.query(
    "SELECT pg_advisory_xact_lock(hashtextextended('hex-support-schema',0))",
  );
  if (action === 'iam') {
    const existing = await db.query(
      "SELECT 1 FROM information_schema.schemata WHERE schema_name='iam'",
    );
    if (existing.rowCount) {
      throw new Error(
        'IAM already exists. Refusing to modify existing authentication tables.',
      );
    }
    await db.query(
      await readFile(
        new URL('../docs/sql/000-iam.sql', import.meta.url),
        'utf8',
      ),
    );
  } else {
    await db.query('CREATE SCHEMA IF NOT EXISTS support');
    await db.query(
      'CREATE TABLE IF NOT EXISTS support.schema_versions(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())',
    );
    for (const name of [
      '001-support.sql',
      '002-workflows.sql',
      '003-public-intake.sql',
      '004-knowledge-faq.sql',
      '005-website-cms.sql',
    ]) {
      const text = await readFile(
        new URL(`../docs/sql/${name}`, import.meta.url),
        'utf8',
      );
      const checksum = createHash('sha256').update(text).digest('hex');
      const existing = await db.query(
        'SELECT checksum FROM support.schema_versions WHERE name=$1',
        [name],
      );
      if (existing.rowCount) {
        if (existing.rows[0].checksum !== checksum) {
          throw new Error(
            `Applied SQL changed: ${name}. Add a new versioned SQL file.`,
          );
        }
        continue;
      }
      await db.query(text);
      await db.query(
        'INSERT INTO support.schema_versions(name,checksum) VALUES($1,$2)',
        [name, checksum],
      );
    }
  }
  await db.query('COMMIT');
  console.log(
    action === 'iam'
      ? 'Standalone IAM schema created.'
      : 'Support schema is up to date.',
  );
} catch (error) {
  await db.query('ROLLBACK');
  throw error;
} finally {
  db.release();
  await pool.end();
}
