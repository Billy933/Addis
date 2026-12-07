import { randomUUID } from 'node:crypto';
import { uploadSchema } from '@hex-support/contracts';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { notify, rows, transaction } from '../../db/client';
import {
  downloadUrl,
  inspectObject,
  requireStorage,
  uploadUrl,
} from '../../lib/storage';
import type { AppEnv } from '../../types/context';

export const files = new Hono<AppEnv>();

files.post('/', async (c) => {
  requireStorage();
  const actor = c.get('actor');
  const input = uploadSchema.parse(await c.req.json());
  const id = randomUUID();
  const key = `quarantine/${actor.tenantId}/${actor.id}/${id}`;
  await transaction(async (db) => {
    await db.query(
      'INSERT INTO support.attachments(id,tenant_id,owner_id,filename,content_type,size,storage_key) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [
        id,
        actor.tenantId,
        actor.id,
        input.filename,
        input.contentType,
        input.size,
        key,
      ],
    );
  }, actor);
  return c.json(
    { data: { id, url: await uploadUrl(key, input.contentType) } },
    201,
  );
});

files.post('/:id/complete', async (c) => {
  const actor = c.get('actor');
  const id = z.uuid().parse(c.req.param('id'));
  requireStorage();
  await transaction(async (db) => {
    const [item] = await rows<{
      storage_key: string;
      size: number;
      content_type: string;
      state: string;
    }>(
      db,
      'SELECT storage_key,size,content_type,state FROM support.attachments WHERE id=$1 AND owner_id=$2 AND tenant_id=$3 FOR UPDATE',
      [id, actor.id, actor.tenantId],
    );
    if (!item) {
      throw new HTTPException(404, { message: 'Upload not found' });
    }
    if (item.state !== 'uploading') {
      return;
    }
    const info = await inspectObject(item.storage_key);
    if (
      info.ContentLength !== item.size ||
      info.ContentType !== item.content_type
    ) {
      throw new HTTPException(400, {
        message: 'Uploaded file metadata does not match',
      });
    }
    await db.query(
      "UPDATE support.attachments SET state='pending_scan' WHERE id=$1",
      [id],
    );
    await notify(db, 'scan_attachment', { id });
  }, actor);
  return c.json({ data: { ok: true } }, 202);
});

files.get('/:id', async (c) => {
  const actor = c.get('actor');
  const id = z.uuid().parse(c.req.param('id'));
  return c.json({
    data: await transaction(async (db) => {
      const [file] = await rows<{
        id: string;
        filename: string;
        size: number;
        state: string;
      }>(
        db,
        'SELECT id,filename,size,state FROM support.attachments WHERE id=$1',
        [id],
      );
      if (!file) {
        throw new HTTPException(404, { message: 'Attachment not found' });
      }
      return file;
    }, actor),
  });
});

files.get('/:id/download', async (c) => {
  requireStorage();
  const actor = c.get('actor');
  const id = z.uuid().parse(c.req.param('id'));
  const result = await transaction(async (db) => {
    const [file] = await rows<{
      storage_key: string;
      filename: string;
      content_type: string;
    }>(
      db,
      "SELECT storage_key,filename,content_type FROM support.attachments WHERE id=$1 AND state='clean'",
      [id],
    );
    if (!file) {
      throw new HTTPException(404, { message: 'Attachment unavailable' });
    }
    return {
      url: await downloadUrl(
        file.storage_key,
        file.filename,
        file.content_type,
      ),
    };
  }, actor);
  return c.json({ data: result });
});
