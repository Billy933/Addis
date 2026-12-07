import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

test('Product tour and vendor dependencies transform in Vite development mode', async (t) => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const cacheDir = await mkdtemp(path.join(tmpdir(), 'hex-tour-vite-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const server = await createServer({
    root,
    configFile: path.join(root, 'vite.config.ts'),
    cacheDir,
    logLevel: 'silent',
    server: {
      middlewareMode: true,
      watch: null,
      hmr: false,
      preTransformRequests: false,
    },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  t.after(() => server.close());

  const template = await readFile(path.join(root, 'index.html'), 'utf8');
  const publicHtml = await server.transformIndexHtml('/', template);
  const internalHtml = await server.transformIndexHtml(
    '/internal/sign-in',
    template,
  );
  assert.match(publicHtml, /GTM-KBHJ5DL6/);
  assert.doesNotMatch(publicHtml, /__GTM_NONCE__/);
  assert.doesNotMatch(
    internalHtml,
    /googletagmanager|GTM-KBHJ5DL6|__GTM_NONCE__/,
  );

  const tour = await server.transformRequest(
    '/src/features/marketing/product-tour.tsx',
  );
  assert.ok(tour);
  assert.match(tour.code, /product-tour-animation/);
  assert.doesNotMatch(tour.code, /\/design\/moments\/moments\.js/);
  const animation = await server.transformRequest(
    '/src/features/marketing/product-tour-animation.ts',
  );
  assert.ok(animation);
  assert.match(animation.code, /\/src\/vendor\/taste\/lib\.js/);
  assert.match(
    animation.code,
    /\/src\/vendor\/taste\/pinned-chapters\/moment\.js/,
  );
  for (const dependency of [
    '/src/vendor/taste/lib.js',
    '/src/vendor/taste/pinned-chapters/moment.js',
  ]) {
    assert.ok(await server.transformRequest(dependency));
  }
});
