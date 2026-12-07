# Local verification

Unit tests run without a database:

```bash
pnpm test
```

The integration suite uses a dedicated disposable PostgreSQL instance at `127.0.0.1:55438`. It truncates support records in that instance and provisions synthetic test identities. Never run it on a reused database. Its URL guard rejects other ports/hosts.

Example on a Linux machine with PostgreSQL 18 tools, run as a regular user:

```bash
/usr/lib/postgresql/18/bin/initdb -D /tmp/hex-support-test-pg -A trust --no-locale --encoding=UTF8
/usr/lib/postgresql/18/bin/pg_ctl -D /tmp/hex-support-test-pg -l /tmp/hex-support-test-pg.log -o '-k /tmp -p 55438 -h 127.0.0.1' start
DATABASE_URL=postgresql://YOUR_LOCAL_USER@127.0.0.1:55438/postgres pnpm exec tsx scripts/database.ts iam
DATABASE_URL=postgresql://YOUR_LOCAL_USER@127.0.0.1:55438/postgres pnpm exec tsx scripts/database.ts apply
TEST_DATABASE_URL=postgresql://YOUR_LOCAL_USER@127.0.0.1:55438/postgres pnpm exec tsx --test tests/contracts.test.ts tests/integration.ts
/usr/lib/postgresql/18/bin/pg_ctl -D /tmp/hex-support-test-pg stop
```

The suite creates a non-superuser application role to ensure row-security checks are meaningful. It covers authentication, customer/staff separation, cross-tenant and cross-requester denial, internal-note privacy, idempotency, concurrency conflicts, article publication privacy, live chat, chat conversion, status ingestion/signatures, SLA pause/resume, last-admin protection and background job failure recovery.

Public intake tests also cover account-free company requests, contact persistence, unchanged IAM user count, receipt-only responses, safe retries, anonymous read denial, company search for staff, actual reply text in the outbox, internal-note privacy, forbidden fields/attachments, honeypot, origin checks, and both IP/email limits. Unit tests verify that customer email messages require no login or private portal link. Runtime smoke checks use staff sessions and submit a request without a cookie through the frontend proxy.

The public-intake change also passed headless Chrome checks against the disposable database: empty-form validation, desktop and 390px mobile layouts, an account-free submission with receipt, unchanged IAM account count, the staff-only login (including an old customer-mode URL), staff contact visibility, reply text in the outbox and legacy customer URL redirects. The browser had no uncaught runtime exceptions. This was browser emulation, not a physical mobile-device test; no real email provider was used.

For HTTP smoke checks, build and start the production API and separate frontend against that test database with synthetic environment values, then check `/`, `/knowledge`, `/internal`, `/internal/sign-in`, `/api/health/ready` and `/api/openapi.json`. Legacy `/agent` and `/sign-in` frontend URLs redirect to the internal area in the browser. The runtime smoke script starts the API on 4186, frontend/proxy on 4188, then stops them. The backend automatically starts its background jobs and exposes the authenticated internal scanner on the same port. The smoke test checks those app-local production bundles, including cookies through the proxy. Do not reuse integration credentials outside the disposable instance.

Frontend SEO tests build an isolated server-rendering bundle and run real HTTP requests against a stub public API. They check initial product/FAQ/article HTML, canonical and sharing metadata, JSON-LD, published-answer refresh, private-route isolation, sitemap/robots behavior, missing pages, redirects and API outages. The database integration suite separately verifies that the sitemap API excludes drafts and archived records while retaining reviewed published snapshots. See [SEO setup](seo.md) for live-domain validation.

Before production acceptance, validate real email delivery, private bucket CORS and download isolation, actual antivirus verdicts, external monitoring ingestion, session expiry, proxy behavior, backup restoration and the complete customer/staff flows on desktop and mobile browsers. Local source/build/API tests do not replace those environment-specific checks.

The production dependency audit was run during implementation. Patched Hono, Node server, Zod and deepmerge-ts versions remove the high/moderate findings. One low advisory remains in `deepmerge@4.3.1`, reached through Mesob auth → Resend → React Email rendering → html-to-text. No upstream patch is published. This application sends plain text notifications and does not pass untrusted object graphs to that HTML rendering path. Track [GHSA-gcqx-w48m-w2h4](https://github.com/advisories/GHSA-gcqx-w48m-w2h4) and re-audit before release; do not treat this assessment as an upstream fix.
