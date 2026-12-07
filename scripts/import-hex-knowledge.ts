import { createHash, randomUUID } from 'node:crypto';
import { articleSchema } from '@hex-support/contracts';
import { Pool } from 'pg';
import { loadKnowledgeCatalog } from './knowledge-catalog';

if (process.argv.slice(2).some((argument) => argument !== '--publish')) {
  throw new Error(
    'Use knowledge:import to validate, or knowledge:import --publish to insert new published guides.',
  );
}
const catalog = await loadKnowledgeCatalog();
const summary = {
  sourceCommit: catalog.sourceCommit,
  articles: catalog.articles.length,
  english: catalog.articles.filter((article) => article.locale === 'en').length,
  amharic: catalog.articles.filter((article) => article.locale === 'am').length,
};
if (!process.argv.includes('--publish')) {
  console.log(
    JSON.stringify({ mode: 'validate', ...summary, databaseChanged: false }),
  );
} else {
  if (!process.env.DATABASE_URL) {
    throw new Error('Set the support backend DATABASE_URL before importing.');
  }
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10000,
    statement_timeout: 15000,
    max: 1,
  });
  const db = await pool.connect();
  const batchId = randomUUID();
  const authorId = '00000000-0000-0000-0000-000000000000';
  const inserted: string[] = [];
  const preserved: string[] = [];
  try {
    await db.query('BEGIN');
    await db.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('hex-support-knowledge-import',0))",
    );
    const categories = new Set(
      (
        await db.query<{ slug: string }>('SELECT slug FROM support.categories')
      ).rows.map((row) => row.slug),
    );
    for (const guide of catalog.articles) {
      if (!categories.has(guide.category)) {
        throw new Error(`Support category missing: ${guide.category}`);
      }
      const article = articleSchema.parse({ ...guide, state: 'published' });
      const content = JSON.stringify(article);
      const result = await db.query<{ id: string }>(
        `INSERT INTO support.articles
         (slug,locale,title,summary,category,body,video_url,state,author_id,published_content,published_at,is_faq)
         VALUES($1,$2,$3,$4,$5,$6,$7,'published',$8,$9::jsonb,now(),$10)
         ON CONFLICT(slug,locale) DO NOTHING RETURNING id`,
        [
          article.slug,
          article.locale,
          article.title,
          article.summary,
          article.category,
          article.body,
          article.videoUrl,
          authorId,
          content,
          article.isFaq,
        ],
      );
      const identity = `${article.slug}:${article.locale}`;
      const id = result.rows[0]?.id;
      if (!id) {
        preserved.push(identity);
        continue;
      }
      await db.query(
        'INSERT INTO support.article_revisions(article_id,author_id,content) VALUES($1,$2,$3::jsonb)',
        [id, authorId, content],
      );
      await db.query(
        `INSERT INTO support.audit_events(actor_id,tenant_id,action,entity_id,data)
         VALUES(NULL,$1,'knowledge_imported',$2,$3::jsonb)`,
        [
          process.env.AUTH_STAFF_TENANT || 'hex-support',
          id,
          JSON.stringify({
            batchId,
            sourceProject: catalog.sourceProject,
            sourceCommit: catalog.sourceCommit,
            reviewedOn: catalog.reviewedOn,
            sourcePaths: guide.sources,
            contentHash: createHash('sha256').update(content).digest('hex'),
          }),
        ],
      );
      inserted.push(identity);
    }
    await db.query('COMMIT');
    console.log(
      JSON.stringify({
        mode: 'publish',
        batchId,
        ...summary,
        inserted: inserted.length,
        preserved: preserved.length,
        insertedGuides: inserted,
      }),
    );
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
    await pool.end();
  }
}
