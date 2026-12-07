import assert from 'node:assert/strict';
import test from 'node:test';
import { createJobRunner } from '@hex-support/api/background-runner';

test('Stopping background jobs drains the active operation without starting another cycle', async () => {
  let release = () => {};
  let started = () => {};
  const ready = new Promise<void>((resolve) => {
    started = resolve;
  });
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let cycles = 0;
  let maintenance = 0;
  const runner = createJobRunner({
    intervalMs: 1,
    outbox: async () => {
      cycles++;
      started();
      await pending;
    },
    maintenance: async () => {
      maintenance++;
    },
    onError: () => assert.fail('Unexpected failure'),
  });
  await ready;
  let stopped = false;
  const drained = runner.stop().then(() => {
    stopped = true;
  });
  await Promise.resolve();
  assert.equal(stopped, false);
  assert.equal(cycles, 1);
  release();
  await drained;
  assert.equal(cycles, 1);
  assert.equal(maintenance, 0);
});
test('Stopping background jobs interrupts a long idle delay', {
  timeout: 2000,
}, async () => {
  let completed = () => {};
  const ready = new Promise<void>((resolve) => {
    completed = resolve;
  });
  const runner = createJobRunner({
    intervalMs: 60000,
    outbox: async () => {},
    maintenance: async () => {
      completed();
    },
    onError: () => assert.fail('Unexpected failure'),
  });
  await ready;
  await runner.stop();
});
test('Background jobs recover after an operation fails', {
  timeout: 2000,
}, async () => {
  let ready = () => {};
  const retried = new Promise<void>((resolve) => {
    ready = resolve;
  });
  let calls = 0;
  const errors: unknown[] = [];
  const runner = createJobRunner({
    intervalMs: 1,
    outbox: async () => {
      calls++;
      if (calls === 1) {
        throw new Error('Temporary delivery error');
      }
      ready();
    },
    maintenance: async () => {},
    onError: (error) => {
      errors.push(error);
    },
  });
  await retried;
  await runner.stop();
  assert.ok(calls >= 2);
  assert.equal(errors.length, 1);
});
