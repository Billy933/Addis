import { setTimeout as delay } from 'node:timers/promises';

type BackgroundTasks = {
  outbox: () => Promise<void>;
  maintenance: () => Promise<void>;
  intervalMs: number;
  onError: (error: unknown) => void;
};
export function createJobRunner(tasks: BackgroundTasks) {
  const stop = new AbortController();
  const done = (async () => {
    let nextMaintenance = 0;
    while (!stop.signal.aborted) {
      try {
        await tasks.outbox();
        if (!stop.signal.aborted && Date.now() >= nextMaintenance) {
          await tasks.maintenance();
          nextMaintenance = Date.now() + 60000;
        }
      } catch (error) {
        tasks.onError(error);
      }
      if (!stop.signal.aborted) {
        await delay(tasks.intervalMs, undefined, { signal: stop.signal }).catch(
          () => undefined,
        );
      }
    }
  })();
  return {
    async stop() {
      stop.abort();
      await done;
    },
  };
}
