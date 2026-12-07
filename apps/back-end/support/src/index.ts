import { serve } from '@hono/node-server';
import { app } from './app';
import { startBackgroundJobs } from './background/scheduler';
import { env } from './config/env';
import { pool } from './db/client';

let background: ReturnType<typeof startBackgroundJobs> | undefined;
const server = serve(
  { fetch: app.fetch, port: env.PORT, hostname: '0.0.0.0' },
  (info) => {
    console.log(`Hex Support API listening on ${info.port}`);
    background = startBackgroundJobs();
  },
);
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (stopping) {
      return;
    }
    stopping = true;
    const drained = background?.stop();
    server.close(async () => {
      await drained;
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 45000).unref();
  });
}
