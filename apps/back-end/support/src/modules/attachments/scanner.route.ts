import { timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { env } from '../../config/env';
import { scanWithClamav } from '../../lib/clamav';
import type { AppEnv } from '../../types/context';
export const scannerRoutes = new Hono<AppEnv>();
let active = 0;
scannerRoutes.use('/scan', async (c, next) => {
  if (!env.SCAN_TOKEN) {
    return c.json({ error: 'Antivirus scanning is not configured' }, 503);
  }
  const received = Buffer.from(c.req.header('authorization') || '');
  const expected = Buffer.from(`Bearer ${env.SCAN_TOKEN}`);
  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  ) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  if (active >= 5) {
    return c.json({ error: 'Scanner is busy' }, 503);
  }
  active++;
  try {
    await next();
  } finally {
    active--;
  }
});
scannerRoutes.use('/scan', bodyLimit({ maxSize: 10 * 1024 * 1024 }));
scannerRoutes.post('/scan', async (c) => {
  try {
    const bytes = new Uint8Array(await c.req.arrayBuffer());
    const clean = await scanWithClamav(bytes, env.CLAMD_HOST, env.CLAMD_PORT);
    return c.json({ clean });
  } catch {
    return c.json(
      { error: 'Antivirus is unavailable. No clean verdict was issued.' },
      503,
    );
  }
});
