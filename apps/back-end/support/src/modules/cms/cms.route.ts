import {
  type CmsDocument,
  cmsSaveSchema,
  cmsUrl,
} from '@hex-support/contracts';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { audit, pool, rows, transaction } from '../../db/client';
import { requireStaff } from '../../middleware/auth';
import type { AppEnv } from '../../types/context';

export const publicCms = new Hono<AppEnv>();
export const cmsAdmin = new Hono<AppEnv>();
cmsAdmin.use('*', async (c, next) => {
  requireStaff(c.get('actor'), ['editor', 'manager', 'admin']);
  await next();
});
const id = (value: string) => z.uuid().parse(value);
const locale = (value: unknown) =>
  z.enum(['en', 'am']).default('en').parse(value);

publicCms.get('/cms/website', async (c) => {
  const [document] = await rows(
    pool,
    "SELECT published FROM support.cms_documents WHERE kind='website'",
  );
  return c.json({
    data: document?.published || { values: {}, headings: {}, seo: {} },
  });
});
publicCms.get('/blog', async (c) => {
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(10000)
    .default(1)
    .parse(c.req.query('page'));
  const language = locale(c.req.query('locale'));
  const [count] = await rows(
    pool,
    "SELECT count(*)::int AS total FROM support.cms_documents WHERE kind='blog' AND published IS NOT NULL AND published->>'locale'=$1",
    [language],
  );
  const items = await rows(
    pool,
    `SELECT id,published->>'slug' AS slug,published->>'title' AS title,published->>'summary' AS summary,published->>'cover' AS cover,published->>'coverAlt' AS "coverAlt",published->>'author' AS author,published->>'category' AS category,published_at FROM support.cms_documents WHERE kind='blog' AND published IS NOT NULL AND published->>'locale'=$1 ORDER BY published_at DESC,id LIMIT 12 OFFSET $2`,
    [language, (page - 1) * 12],
  );
  return c.json({ data: { items, total: count.total, page } });
});
publicCms.get('/blog-sitemap', async (c) =>
  c.json({
    data: await rows(
      pool,
      "SELECT published->>'slug' AS slug,published->>'locale' AS locale,published_at FROM support.cms_documents WHERE kind='blog' AND published IS NOT NULL AND COALESCE(published->'seo'->>'noindex','false')<>'true' ORDER BY id LIMIT 40000",
    ),
  }),
);
publicCms.get('/blog/:slug', async (c) => {
  const slug = z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(160)
    .parse(c.req.param('slug'));
  const [post] = await rows(
    pool,
    "SELECT id,published AS content,published_at FROM support.cms_documents WHERE kind='blog' AND published->>'slug'=$1 AND published->>'locale'=$2",
    [slug, locale(c.req.query('locale'))],
  );
  if (!post) throw new HTTPException(404, { message: 'Blog post not found' });
  return c.json({ data: post });
});
publicCms.get('/cms/media/:id', async (c) => {
  const [file] = await rows<{ bytes: Buffer; mime: string }>(
    pool,
    'SELECT bytes,mime FROM support.cms_media WHERE id=$1',
    [id(c.req.param('id'))],
  );
  if (!file) throw new HTTPException(404, { message: 'Image not found' });
  c.header('Content-Type', file.mime);
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Cache-Control', 'public, max-age=31536000, immutable');
  return c.body(new Uint8Array(file.bytes));
});
cmsAdmin.get('/documents', async (c) =>
  c.json({
    data: await rows(
      pool,
      "SELECT id,kind,draft->>'title' AS title,draft->>'slug' AS slug,draft->>'locale' AS locale,version,published IS NOT NULL AS live,published_at,updated_at FROM support.cms_documents ORDER BY kind DESC,updated_at DESC",
    ),
  }),
);
cmsAdmin.get('/documents/:id', async (c) => {
  const [document] = await rows(
    pool,
    'SELECT * FROM support.cms_documents WHERE id=$1',
    [id(c.req.param('id'))],
  );
  if (!document) throw new HTTPException(404, { message: 'Content not found' });
  const revisions = await rows(
    pool,
    'SELECT id,action,created_at,author_id FROM support.cms_revisions WHERE document_id=$1 ORDER BY id DESC LIMIT 30',
    [document.id],
  );
  return c.json({ data: { ...document, revisions } });
});
cmsAdmin.get('/documents/:id/revisions/:revision', async (c) => {
  const [revision] = await rows(
    pool,
    'SELECT content FROM support.cms_revisions WHERE document_id=$1 AND id=$2',
    [
      id(c.req.param('id')),
      z.coerce.number().int().positive().parse(c.req.param('revision')),
    ],
  );
  if (!revision)
    throw new HTTPException(404, { message: 'Revision not found' });
  return c.json({ data: revision.content });
});
cmsAdmin.post('/documents/:id', async (c) => {
  const actor = c.get('actor');
  const documentId = id(c.req.param('id'));
  const input = cmsSaveSchema.parse(await c.req.json());
  if (
    input.kind === 'website' &&
    Object.keys(input.content.headings).length > 2500
  )
    throw new HTTPException(400, { message: 'Too many heading overrides' });
  if (input.kind === 'website')
    for (const [key, value] of Object.entries(input.content.values)) {
      if (/\.(src|href|to)$/.test(key) && !cmsUrl.safeParse(value).success)
        throw new HTTPException(400, {
          message: `Invalid destination: ${key}`,
        });
    }
  const document = await transaction(async (db) => {
    const [existing] = await rows<CmsDocument>(
      db,
      'SELECT * FROM support.cms_documents WHERE id=$1 FOR UPDATE',
      [documentId],
    );
    if (
      existing
        ? existing.version !== input.version || existing.kind !== input.kind
        : input.version !== 0
    )
      throw new HTTPException(409, {
        message: 'Another editor changed this content. Reload before saving.',
      });
    if (input.kind === 'website' && input.action === 'unpublish')
      throw new HTTPException(400, {
        message: 'Publish a previous revision to restore website content.',
      });
    const snapshot = JSON.stringify(input.content);
    if (!existing) {
      await db.query(
        'INSERT INTO support.cms_documents(id,kind,draft,author_id) VALUES($1,$2,$3,$4)',
        [documentId, input.kind, snapshot, actor.id],
      );
    }
    const [saved] = await rows<CmsDocument>(
      db,
      `UPDATE support.cms_documents SET draft=$2,version=version+1,updated_at=now(),author_id=$3,
      published=CASE WHEN $4='publish' THEN $2::jsonb WHEN $4='unpublish' THEN NULL ELSE published END,
      published_at=CASE WHEN $4='publish' THEN now() WHEN $4='unpublish' THEN NULL ELSE published_at END
      WHERE id=$1 RETURNING *`,
      [documentId, snapshot, actor.id, input.action],
    );
    await db.query(
      'INSERT INTO support.cms_revisions(document_id,content,action,author_id) VALUES($1,$2,$3,$4)',
      [documentId, snapshot, input.action, actor.id],
    );
    await audit(db, actor, `cms_${input.action}`, documentId, {
      kind: input.kind,
      version: saved.version,
    });
    return saved;
  }, actor).catch((error: unknown) => {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === '23505'
    )
      throw new HTTPException(409, {
        message:
          'This website document or blog slug already exists. Reopen the existing document or choose a unique slug.',
      });
    throw error;
  });
  return c.json({ data: document });
});
cmsAdmin.get('/media', async (c) =>
  c.json({
    data: await rows(
      pool,
      'SELECT id,name,mime,alt,octet_length(bytes) AS size,created_at FROM support.cms_media ORDER BY created_at DESC LIMIT 250',
    ),
  }),
);
cmsAdmin.post('/media', async (c) => {
  const actor = c.get('actor');
  const input = z
    .object({
      name: z.string().min(1).max(200),
      alt: z.string().max(500),
      base64: z
        .string()
        .max(7_000_000)
        .regex(/^[A-Za-z0-9+/]+={0,2}$/),
    })
    .parse(await c.req.json());
  const bytes = Buffer.from(input.base64, 'base64');
  if (bytes.length < 12 || bytes.length > 5 * 1024 * 1024)
    throw new HTTPException(400, {
      message: 'Images must be smaller than 5 MB',
    });
  const mime = bytes
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ? 'image/png'
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      ? 'image/jpeg'
      : bytes.toString('ascii', 0, 4) === 'RIFF' &&
          bytes.toString('ascii', 8, 12) === 'WEBP'
        ? 'image/webp'
        : ['GIF87a', 'GIF89a'].includes(bytes.toString('ascii', 0, 6))
          ? 'image/gif'
          : '';
  if (!mime)
    throw new HTTPException(400, {
      message: 'Upload a PNG, JPEG, WebP or GIF image',
    });
  const file = await transaction(async (db) => {
    const [saved] = await rows(
      db,
      'INSERT INTO support.cms_media(name,mime,bytes,alt,author_id) VALUES($1,$2,$3,$4,$5) RETURNING id,name,mime,alt',
      [input.name, mime, bytes, input.alt, actor.id],
    );
    await audit(db, actor, 'cms_image_uploaded', saved.id as string, {
      name: input.name,
    });
    return saved;
  }, actor);
  return c.json(
    { data: { ...file, url: `/api/public/cms/media/${file.id}` } },
    201,
  );
});
