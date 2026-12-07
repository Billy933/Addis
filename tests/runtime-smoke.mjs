import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

const children = [];
async function launch(
  entry,
  port,
  extra = {},
  application = 'apps/back-end/support',
  readiness = '/api/health/live',
) {
  const child = spawn(process.execPath, [entry], {
    cwd: path.join(root, application),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://hex_support_test@127.0.0.1:55438/postgres',
      AUTH_DATABASE_URL:
        'postgresql://hex_support_test@127.0.0.1:55438/postgres',
      AUTH_SECRET: 'runtime-smoke-secret-only-0123456789-not-for-deployment',
      APP_URL: 'https://support.example.test',
      AUTH_CUSTOMER_TENANTS: 'support-test-a,support-test-b',
      AUTH_STAFF_TENANT: 'support-test-staff',
      RESEND_API_KEY: '',
      EMAIL_FROM: '',
      S3_BUCKET: '',
      SCAN_URL: '',
      BACKGROUND_JOBS_ENABLED: 'true',
      SCAN_TOKEN: 'runtime-scanner-token-only-0123456789-not-production',
      CLAMD_HOST: '127.0.0.1',
      CLAMD_PORT: '1',
      PORT: String(port),
      ...extra,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);
  let diagnostics = '';
  child.stdout.on('data', (chunk) => {
    diagnostics += chunk;
  });
  child.stderr.on('data', (chunk) => {
    diagnostics += chunk;
  });
  for (let attempt = 0; attempt < 50; attempt++) {
    if (child.exitCode !== null) {
      throw new Error(diagnostics);
    }
    try {
      const response = await fetch(`http://127.0.0.1:${port}${readiness}`);
      if (response.ok) {
        return;
      }
    } catch {}
    await delay(100);
  }
  throw new Error(`Process did not become ready: ${diagnostics}`);
}
try {
  await launch('dist/index.js', 4186);
  await launch(
    'server.mjs',
    4188,
    { API_PROXY_TARGET: 'http://127.0.0.1:4186' },
    'apps/front-end/support',
    '/health/live',
  );
  for (const path of [
    '/',
    '/help',
    '/contact',
    '/knowledge',
    '/status',
    '/agent',
    '/internal',
    '/internal/sign-in',
    '/internal/account',
    '/tickets/new',
    '/sign-in',
    '/tickets/example',
  ]) {
    const response = await fetch(`http://127.0.0.1:4188${path}`);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type') || '', /text\/html/);
    assert.match(await response.text(), /Addissystems/);
    assert.ok(response.headers.get('content-security-policy'));
  }
  assert.equal(
    (await fetch('http://127.0.0.1:4188/api/health/ready')).status,
    200,
  );
  const spec = await (
    await fetch('http://127.0.0.1:4188/api/openapi.json')
  ).json();
  assert.equal(spec.openapi, '3.1.0');
  assert.ok(spec.paths['/tickets']);
  assert.match(
    (await (await fetch('http://127.0.0.1:4186/')).json()).data.service,
    /API/,
  );
  const signedIn = await fetch(
    'http://127.0.0.1:4188/api/auth/staff/support-test-staff/sign-in',
    {
      method: 'POST',
      headers: {
        origin: 'https://support.example.test',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        identifier: 'agent@example.test',
        password: 'Integration-Only-Password-372!',
        rememberMe: false,
      }),
    },
  );
  assert.equal(signedIn.status, 200, await signedIn.clone().text());
  const sessionCookie = signedIn.headers.get('set-cookie');
  assert.match(sessionCookie || '', /HttpOnly/i);
  assert.match(sessionCookie || '', /Secure/i);
  const session = await fetch('http://127.0.0.1:4188/api/session', {
    headers: {
      cookie: sessionCookie.split(';')[0],
      'x-support-mode': 'staff',
      'x-support-tenant': 'support-test-staff',
    },
  });
  assert.equal(session.status, 200);
  assert.equal((await session.json()).data.tenantId, 'support-test-staff');
  const guest = await fetch('http://127.0.0.1:4188/api/public/tickets', {
    method: 'POST',
    headers: {
      origin: 'https://support.example.test',
      'content-type': 'application/json',
      'idempotency-key': crypto.randomUUID(),
    },
    body: JSON.stringify({
      companyName: 'Runtime Example',
      contactName: 'Runtime Contact',
      contactEmail: 'runtime@example.test',
      subject: 'Public request through proxy',
      description: 'Testing account-free intake through the frontend proxy.',
      category: 'invoices',
    }),
  });
  assert.equal(guest.status, 201, await guest.clone().text());
  assert.match((await guest.json()).data.reference, /^HEX-\d{4}-\d{8}$/);

  const privateResponse = await fetch('http://127.0.0.1:4188/api/tickets');
  assert.equal(privateResponse.status, 401);
  assert.equal(
    (
      await fetch('http://127.0.0.1:4186/internal/scan', {
        method: 'POST',
        body: 'sample',
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await fetch('http://127.0.0.1:4186/internal/scan', {
        method: 'POST',
        headers: {
          authorization:
            'Bearer runtime-scanner-token-only-0123456789-not-production',
        },
        body: 'sample',
      })
    ).status,
    503,
  );
  console.log(
    'Passed: one frontend and one backend with automatic background jobs, SPA deep links, same-origin API proxy and session cookies, security headers, readiness, OpenAPI, authentication boundary, internal scanner authorization and engine failure handling.',
  );
} finally {
  for (const child of children) {
    child.kill('SIGTERM');
    await new Promise((resolve) => {
      if (child.exitCode !== null) {
        resolve();
        return;
      }
      const timer = setTimeout(() => {
        child.kill('SIGKILL');
        resolve();
      }, 5000);
      child.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
}
