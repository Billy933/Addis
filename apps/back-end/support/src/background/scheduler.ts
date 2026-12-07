import { env } from '../config/env';
import { maintenance, processOutbox } from './jobs';
import { createJobRunner } from './runner';
export function startBackgroundJobs() {
  if (env.BACKGROUND_JOBS_ENABLED !== 'true') {
    return { async stop() {} };
  }
  console.log('Hex Support background jobs started');
  return createJobRunner({
    outbox: processOutbox,
    maintenance,
    intervalMs: env.BACKGROUND_INTERVAL_MS,
    onError: (error) =>
      console.error(
        JSON.stringify({
          event: 'background_jobs_error',
          message:
            error instanceof Error ? error.message : 'Background cycle failed',
        }),
      ),
  });
}
