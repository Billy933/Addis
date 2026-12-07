import { createHmac } from 'node:crypto';
import {
  articleSchema,
  faqQuerySchema,
  pageSchema,
} from '@hex-support/contracts';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { env } from '../../config/env';
import { audit, pool, rows, transaction } from '../../db/client';
import { requireStaff } from '../../middleware/auth';
import type { AppEnv } from '../../types/context';

export const publicKnowledge = new Hono<AppEnv>();

export const knowledgeAdmin = new Hono<AppEnv>();

knowledgeAdmin.use('/articles', async (c, next) => {
  requireStaff(c.get('actor'), ['editor', 'manager', 'admin']);
  await next();
});

knowledgeAdmin.use('/articles/*', async (c, next) => {
  requireStaff(c.get('actor'), ['editor', 'manager', 'admin']);
  await next();
});

publicKnowledge.get('/sitemap', async (c) => {
  const articles = await rows(
    pool,
    "SELECT slug,locale,published_at FROM support.articles WHERE published_content IS NOT NULL AND state<>'archived' ORDER BY slug,locale LIMIT 49991",
  );
  if (articles.length > 49990)
    throw new HTTPException(503, { message: 'Sitemap requires pagination' });
  return c.json({ data: articles });
});

publicKnowledge.get('/categories', async (c) =>
  c.json({
    data: await rows(
      pool,
      "SELECT c.slug,c.name,c.description,c.icon,count(a.id)::int AS articles FROM support.categories c LEFT JOIN support.articles a ON a.published_content->>'category'=c.slug AND a.published_content IS NOT NULL AND a.state<>'archived' GROUP BY c.slug ORDER BY c.name",
    ),
  }),
);

function publishedQuery(query: Record<string, string>, faqs = false) {
  const { q, category, page, locale, limit } = faqQuerySchema.parse(query);
  const values: unknown[] = [locale];
  const where = [
    'published_content IS NOT NULL',
    "state<>'archived'",
    'locale=$1',
  ];
  if (faqs) {
    where.push("published_content->>'isFaq'='true'");
  }
  if (category) {
    values.push(category);
    where.push(`published_content->>'category'=$${values.length}`);
  }
  if (q) {
    values.push(q);
    where.push(
      `(to_tsvector('simple',coalesce(published_content->>'title','')||' '||coalesce(published_content->>'summary','')||' '||coalesce(published_content->>'body','')) @@ plainto_tsquery('simple',$${values.length}) OR published_content->>'title' ILIKE '%'||$${values.length}||'%')`,
    );
  }
  return { values, where: where.join(' AND '), page, limit: faqs ? limit : 20 };
}

publicKnowledge.get('/articles', async (c) => {
  const { values, where, page, limit } = publishedQuery(c.req.query());
  const [count] = await rows<{ total: number }>(
    pool,
    `SELECT count(*)::int AS total FROM support.articles WHERE ${where}`,
    values,
  );
  const items = await rows(
    pool,
    `SELECT id,slug,locale,published_content->>'title' AS title,published_content->>'summary' AS summary,published_content->>'category' AS category,COALESCE(published_content->>'isFaq'='true',false) AS is_faq,published_at FROM support.articles WHERE ${where} ORDER BY published_at DESC,id LIMIT 20 OFFSET $${values.length + 1}`,
    [...values, (page - 1) * limit],
  );
  return c.json({ data: { items, total: count.total, page } });
});

publicKnowledge.get('/faqs', async (c) => {
  const { values, where, page, limit } = publishedQuery(c.req.query(), true);
  const [count] = await rows<{ total: number }>(
    pool,
    `SELECT count(*)::int AS total FROM support.articles WHERE ${where}`,
    values,
  );
  const items = await rows(
    pool,
    `SELECT slug,locale,published_content->>'title' AS question,published_content->>'body' AS answer,published_content->>'category' AS category,COALESCE(published_content->>'videoUrl','') AS "videoUrl" FROM support.articles WHERE ${where} ORDER BY published_at DESC,id LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, limit, (page - 1) * limit],
  );
  return c.json({ data: { items, total: count.total, page, pageSize: limit } });
});

publicKnowledge.get('/articles/:slug', async (c) => {
  const locale = z
    .enum(['en', 'am'])
    .default('en')
    .parse(c.req.query('locale'));
  const [article] = await rows(
    pool,
    "SELECT id,slug,locale,published_content AS content,published_at FROM support.articles WHERE slug=$1 AND locale=$2 AND published_content IS NOT NULL AND state<>'archived'",
    [c.req.param('slug'), locale],
  );
  if (!article) {
    throw new HTTPException(404, { message: 'Article not found' });
  }
  return c.json({ data: article });
});

publicKnowledge.post('/articles/:id/feedback', async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  const { helpful } = z
    .object({ helpful: z.boolean() })
    .parse(await c.req.json());
  const visitor = c.req.header('x-support-visitor');
  if (!visitor || !z.uuid().safeParse(visitor).success) {
    throw new HTTPException(400, { message: 'Visitor identifier required' });
  }
  const hash = createHmac('sha256', env.AUTH_SECRET)
    .update(visitor)
    .digest('hex');
  const result = await rows(
    pool,
    "INSERT INTO support.article_feedback(article_id,visitor_hash,helpful) SELECT id,$2,$3 FROM support.articles WHERE id=$1 AND published_content IS NOT NULL AND state<>'archived' ON CONFLICT(article_id,visitor_hash) DO UPDATE SET helpful=excluded.helpful RETURNING article_id",
    [id, hash, helpful],
  );
  if (!result.length) {
    throw new HTTPException(404, { message: 'Article not found' });
  }
  return c.json({ data: { ok: true } });
});

knowledgeAdmin.get('/articles', async (c) => {
  const { q, page } = pageSchema.parse(c.req.query());
  const kind = z
    .enum(['all', 'faq', 'guide'])
    .default('all')
    .parse(c.req.query('kind'));
  const condition =
    kind === 'all' ? '' : ` AND is_faq=${kind === 'faq' ? 'true' : 'false'}`;
  const items = await rows(
    pool,
    `SELECT id,slug,locale,title,category,is_faq,state,version,published_at,updated_at FROM support.articles WHERE title ILIKE '%'||$1||'%'${condition} ORDER BY updated_at DESC,id LIMIT 25 OFFSET $2`,
    [q, (page - 1) * 25],
  );
  const [count] = await rows<{ total: number }>(
    pool,
    `SELECT count(*)::int AS total FROM support.articles WHERE title ILIKE '%'||$1||'%'${condition}`,
    [q],
  );
  return c.json({ data: { items, total: count.total, page } });
});

knowledgeAdmin.get('/articles/:id', async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  const [article] = await rows(
    pool,
    'SELECT * FROM support.articles WHERE id=$1',
    [id],
  );
  if (!article) {
    throw new HTTPException(404, { message: 'Article not found' });
  }
  const revisions = await rows(
    pool,
    'SELECT id,author_id,content,created_at FROM support.article_revisions WHERE article_id=$1 ORDER BY id DESC LIMIT 25',
    [id],
  );
  return c.json({ data: { ...article, revisions } });
});

knowledgeAdmin.post('/articles', async (c) => {
  const actor = c.get('actor');
  const input = articleSchema.parse(await c.req.json());
  const result = await transaction(async (db) => {
    const [article] = await rows<{ id: string }>(
      db,
      `INSERT INTO support.articles(slug,locale,title,summary,category,body,video_url,state,author_id,published_content,published_at,is_faq) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,CASE WHEN $8='published' THEN now() ELSE NULL END,$11) RETURNING id`,
      [
        input.slug,
        input.locale,
        input.title,
        input.summary,
        input.category,
        input.body,
        input.videoUrl,
        input.state,
        actor.id,
        input.state === 'published' ? JSON.stringify(input) : null,
        input.isFaq,
      ],
    );
    await db.query(
      'INSERT INTO support.article_revisions(article_id,author_id,content) VALUES($1,$2,$3)',
      [article.id, actor.id, JSON.stringify(input)],
    );
    await audit(db, actor, 'article_created', article.id, {
      state: input.state,
    });
    return article;
  }, actor);
  return c.json({ data: result }, 201);
});

knowledgeAdmin.put('/articles/:id', async (c) => {
  const actor = c.get('actor');
  const id = z.uuid().parse(c.req.param('id'));
  const input = articleSchema.parse(await c.req.json());
  if (input.version === undefined) {
    throw new HTTPException(400, { message: 'Version required' });
  }
  await transaction(async (db) => {
    const [article] = await rows(
      db,
      `UPDATE support.articles SET title=$2,summary=$3,category=$4,body=$5,video_url=$6,state=$7,version=version+1,updated_at=now(),is_faq=$12,published_content=CASE WHEN $7='published' THEN $8::jsonb ELSE published_content END,published_at=CASE WHEN $7='published' THEN now() ELSE published_at END WHERE id=$1 AND version=$9 AND slug=$10 AND locale=$11 RETURNING id`,
      [
        id,
        input.title,
        input.summary,
        input.category,
        input.body,
        input.videoUrl,
        input.state,
        JSON.stringify(input),
        input.version,
        input.slug,
        input.locale,
        input.isFaq,
      ],
    );
    if (!article) {
      throw new HTTPException(409, {
        message:
          'Article changed, or slug/language was altered. Refresh before saving.',
      });
    }
    await db.query(
      'INSERT INTO support.article_revisions(article_id,author_id,content) VALUES($1,$2,$3)',
      [id, actor.id, JSON.stringify(input)],
    );
    await audit(db, actor, 'article_updated', id, { state: input.state });
  }, actor);
  return c.json({ data: { ok: true } });
});
