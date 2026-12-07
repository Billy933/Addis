# Addissystems website & Hex Support

The Addissystems e-invoice website and Hex help center now share one frontend and one Hono backend. The product website is at `/`, sales enquiries at `/contact`, the help center at `/help`, FAQs at `/knowledge?view=faq`, and staff sign-in at `/internal/sign-in`. The public navigation has no staff controls; the internal workspace has its own layout and session handling. See [website integration and SMTP setup](docs/website-integration.md) for the route map and deployment details.

Public pages include initial rendered HTML, canonical URLs, sharing metadata and a published-content sitemap. Configure `SITE_URL` in the frontend environment before enabling production indexing; see [SEO configuration and deployment checks](docs/seo.md).

Staff can manage website copy, images, headings, SEO and blog publishing at `/internal/cms`. Apply the additive CMS migration with `pnpm db:apply`; see [Website CMS setup and publishing](docs/website-cms.md).

A separate full-stack support application for Hex. React, TanStack Router/Query, Mesob UI 0.6.34, Hono, PostgreSQL, Mesob IAM, built-in background jobs, and optional antivirus integration.

## Project structure

There are exactly two applications: one Hono backend and one React/TanStack frontend. Background processing and the internal antivirus gateway run inside the backend process. Shared contracts are a library, not a separate service.

```text
apps/
├── back-end/support/
│   ├── src/
│   │   ├── index.ts                 # HTTP startup and graceful shutdown
│   │   ├── app.ts                   # Hono application composition
│   │   ├── config/                  # Validated environment
│   │   ├── db/                      # Connections, scoped transactions and SQL helpers
│   │   ├── middleware/              # Authentication, HTTP security and errors
│   │   ├── routes/                  # API route registration
│   │   ├── modules/
│   │   │   ├── tickets/             # Routes, reusable ticket services and SLA calendar
│   │   │   ├── knowledge/           # Public articles and editorial routes
│   │   │   ├── status/              # Monitoring, incidents and maintenance
│   │   │   ├── chat/                # Customer and staff conversations
│   │   │   ├── attachments/         # Private files and internal scan endpoint
│   │   │   └── staff/               # Team, policies, reports and audit
│   │   ├── background/              # Job runner, delivery, scans and scheduled checks
│   │   ├── lib/                     # Object storage and antivirus clients
│   │   ├── docs/                    # OpenAPI document
│   │   └── types/                   # Hono context types
│   ├── .env / .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── tsup.config.ts
│   └── Dockerfile
└── front-end/support/
    ├── src/
    │   ├── main.tsx                 # React bootstrap
    │   ├── router.tsx               # TanStack router configuration
    │   ├── routes/                  # File-based URL routes and access wrappers
    │   ├── features/                # Individual pages and domain types
    │   ├── components/              # Shared controls and layouts
    │   ├── hooks/                   # Reusable React hooks
    │   ├── providers/               # Mesob UI, query and session providers
    │   └── lib/                     # HTTP client and query configuration
    ├── public/
    ├── .env / .env.example
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    └── Dockerfile
packages/contracts/                  # Shared Zod validation, types and permissions
scripts/                             # Environment loader and database operator tools
```

Use `modules/<feature>` for backend changes and `features/<feature>` for frontend changes. Route files connect URLs to feature pages; they do not contain the full page implementation. Shared validation lives in `packages/contracts`. The TanStack Vite plugin generates `routeTree.gen.ts` and splits route code automatically; do not edit generated files. See [TanStack's Vite routing setup](https://tanstack.com/router/latest/docs/installation/with-vite).

Each app retains its own dependencies, environment, TypeScript configuration, build and Dockerfile. pnpm creates each app's `node_modules`; Turbo creates `.turbo` when tasks run. Generated folders should not be committed.

```bash
pnpm dev                         # Backend (including jobs) and frontend
pnpm dev:api                      # Backend only
pnpm dev:web                      # Frontend only
pnpm build
pnpm start                       # Both production applications
pnpm start:api
pnpm start:web
```

## Ask Hex chatbot

Ask Hex uses published knowledge articles to answer questions through Groq, with guide-search and contact-support fallbacks. Add `GROQ_API_KEY` to the backend `.env` and restart the backend to enable AI answers. The default model is `openai/gpt-oss-20b`; seeded draft guides must be reviewed and published first. See [setup, limits and validation](docs/ai-assistant-plan.md).

## Import Hex client knowledge

A source-backed catalogue provides 54 English and 12 Amharic client guides. Run `pnpm knowledge:import` to validate it, then `pnpm knowledge:import --publish` to add new published articles to the configured support database. Existing articles and staff edits are preserved. See [content provenance and import behavior](docs/knowledge/README.md).

## FAQs in the knowledge base

FAQs use the same articles, categories, languages, revisions and publishing controls. In **Staff console → Knowledge base**, create or edit an article, enable **Display this article as an FAQ**, use its title as the question and content as the answer, then publish. The content-type filter lists FAQ entries separately. Customers browse expandable answers at `/knowledge?view=faq`; the home page shows up to five published English FAQs and stays hidden when there are none.

Ask Hex retrieves FAQs and guides from the same published snapshots. Draft edits never replace a public answer until published, and archived content is excluded from both FAQ browsing and chatbot retrieval. If the installation predates FAQ support, apply the missing `004-knowledge-faq.sql` migration with `pnpm db:apply` before importing FAQ content. An installation already using FAQs needs no new migration for the website integration. The initial catalog marks 10 English and 4 Amharic entries as FAQs without duplicating their answers.

## Start with local PostgreSQL

The local PostgreSQL service must already be running. From your own terminal, run:

```bash
cd /home/chala/Desktop/work/hex_dev/hex-support
pnpm db:local
```

Enter your computer's sudo password when prompted. The setup creates a separate `hex_support` database on `127.0.0.1:5432`, a restricted application role, and a separate schema-owner role. It writes random database passwords into the private backend `.env`, preserves `AUTH_SECRET`, applies the IAM/support schemas, and seeds six draft guides. It refuses to replace unrelated database settings or adopt existing databases/roles. Successful setup can be run again without resetting passwords or deleting data.

Then provision your accounts and start the applications:

```bash
pnpm db:provision admin@example.com "Support Administrator" hex-support admin
pnpm db:staff admin@example.com admin
pnpm dev
```

Choose your staff password at the hidden prompt. Open http://localhost:4175; staff sign in directly at http://localhost:4175/internal/sign-in. Customers submit at http://localhost:4175/tickets/new without an account. PostgreSQL runs as your existing system service; `pnpm dev` starts the backend and frontend. Run these commands from `hex-support`, not the parent `hex_dev` directory.

For a different local port, use `pnpm db:local --port 5433`. Operators who already have local PostgreSQL administrator access can use `--no-sudo --admin-user USER --socket /path/to/socket`. The setup is only for a standalone development database; existing Hex IAM is configured separately below.

## Start with your Neon database

Requires Node.js 22.12+ (Node 24 recommended) and pnpm 10.20.0. Dependencies are installed. The backend has one private app-local `.env` preserving the existing generated `AUTH_SECRET`. Existing root settings remain as backend defaults for compatibility; each app-local file overrides those defaults, while inherited deployment variables take precedence. The frontend reads only its own `.env`.

1. Create a Neon database and copy its **direct connection string**, with connection pooling disabled. Paste it into `DATABASE_URL` in `apps/back-end/support/.env`. Root database commands use the API environment. Keep TLS enabled (`sslmode=require` or stricter).
2. For a fresh standalone database, leave `AUTH_DATABASE_URL` empty and run:

```bash
cd /home/chala/Desktop/work/hex_dev/hex-support
pnpm db:iam
pnpm db:apply
pnpm db:seed
```

`db:iam` creates the IAM schema only when it does not already exist. It refuses to modify an existing IAM schema. `db:apply` applies checksummed, versioned support SQL transactionally under a database lock. Never edit an applied SQL file; add a new reviewed version and register it in `scripts/database.ts`.

3. Provision an administrator. Replace the example address with your own address. The CLI prompts for a password without echoing it; do not put passwords in command arguments.

```bash
pnpm db:provision admin@example.com "Support Administrator" hex-support admin
pnpm db:staff admin@example.com admin
```

Passwords require at least 14 characters, upper/lowercase letters, a number and a symbol. There is no default administrator or default password. Only authorized operators should run provisioning commands.

For noninteractive admin creation, set `SUPPORT_ADMIN_PASSWORD` in the private backend `.env` (or your deployment's secret environment), then run the same `db:provision` and `db:staff` commands. For example, to create `admin@exampl.com`:

```bash
pnpm db:provision admin@exampl.com "Support Administrator" hex-support admin &&
pnpm db:staff admin@exampl.com admin
```

The provisioning CLI reads the environment password only for `admin` identities, validates it before connecting to the database and stores its hash. An empty variable falls back to the hidden prompt or stdin. Remove the bootstrap password from the environment after creation. Existing identities are never overwritten or reset; for an existing admin, run only `db:staff` to grant support access. These commands use the configured production database and create data without applying schema migrations.

4. Run the application. Customers do not need an account or password:

```bash
pnpm dev
```

- Website: http://localhost:4175
- API: http://localhost:4180/api
- Submit a request: http://localhost:4175/tickets/new
- Staff sign-in: http://localhost:4175/internal/sign-in
- API contract: http://localhost:4180/api/openapi.json

Six starting knowledge articles are seeded as **drafts**. Review them in the staff console and publish them explicitly. Status starts as **Unknown**, never fabricated uptime. Only staff sign in. The public request form collects company name, optional TIN/address, contact name/email/optional phone, and request details. It creates a ticket reference without creating an IAM user or a customer session.

For releases with unapplied schema migrations, run `pnpm db:apply` before restarting the application. Migration `003-public-intake.sql` adds company/contact fields while preserving existing tickets. The website integration adds no migrations to an already provisioned support installation: retain the production database and accounts, and follow [existing-production deployment](docs/website-integration.md#reuse-the-existing-production-installation). The seed creates articles only, never default login users or passwords; it is not part of an ordinary application deployment.

## Reuse existing Hex staff accounts

In the backend environment file, keep `DATABASE_URL` pointed at the new support database. Set `AUTH_DATABASE_URL` to a **direct** connection to the existing Hex IAM database and `AUTH_STAFF_TENANT` to the existing platform-admin tenant ID. Run only `pnpm db:apply`; do not run `db:iam` or reprovision existing accounts. Grant support membership to an existing Hex admin identity with `pnpm db:staff EMAIL ROLE`.

Staff identities use Mesob `admin`; support membership is separately checked on every staff request. Support has its own HttpOnly cookies; existing Hex cookies are not accepted as support sessions. Legacy authenticated customer APIs remain compatible with existing integrations, but the website uses only staff sign-in and account-free company requests. Existing customer URLs redirect to the public form.

The IAM connection sets a fixed tenant context per connection pool. **It cannot use a transaction pooler.** A pooled support `DATABASE_URL` is supported when `AUTH_DATABASE_URL` is separately direct. For initial standalone setup, one direct URL is simplest. See [Neon startup-parameter guidance](https://neon.com/docs/connect/connection-errors). Use an unpooled `MIGRATION_DATABASE_URL` for schema administration.

## Features and routes

| Area | Delivered behavior |
| --- | --- |
| Public help center | Search, categories, English/Amharic article filtering, published article pages, tutorial links, feedback |
| Public support requests | No login; company/contact details, validation, numbered receipt, duplicate retry protection, origin checks, IP/email rate limits and honeypot |
| Staff inbox | Company/TIN/email search, contact details, assignment, priority, email replies, internal notes, optimistic concurrency, status transitions |
| Knowledge management | Draft/review/publish/archive, immutable revisions, previous published version preserved during draft editing |
| Existing chat operations | Staff console retains conversation handling and conversion; public visitors use the company request form |
| Service status | Signed monitoring ingestion, stale-check detection, received-check history, incidents and maintenance announcements |
| Support operations | Configurable calendar, holidays, per-priority SLA targets, pause/resume, breach alerts, resolved-ticket auto-close |
| Administration | Team roles, active/inactive membership, last-admin protection, audit history, reports, delivery inspection/retry |
| Delivery | Transactional outbox, job leases, retry/backoff, failed jobs, email-provider idempotency keys |

Public: `/`, `/contact`, `/help`, `/knowledge`, `/articles/:slug`, `/status`, `/tickets/new`.
Staff: `/internal/sign-in`, `/internal`, `/internal/tickets`, `/internal/chats`, `/internal/knowledge`, `/internal/status`, `/internal/team`, `/internal/reports`, `/internal/settings`, `/internal/notifications`, `/internal/audit`, `/internal/account`.

The old `/sign-in`, `/account` and `/agent/*` staff URLs redirect to `/internal` equivalents. Backend API paths stay unchanged. Staff authentication and role checks apply throughout the internal workspace.

Staff roles:

- `agent`: ticket handling, internal notes, own assignment, chat, team visibility.
- `editor`: knowledge editing/publishing; no customer-ticket access.
- `manager`: operations, reassignment, publishing, incidents, reports and delivery recovery.
- `admin`: manager capabilities plus policy changes, staff access changes and audit access.

Public intake is `POST /api/public/tickets`, with a UUID `Idempotency-Key` header. It returns only the ticket reference, never a session, a private ticket identifier, or permission to read tickets. Company/contact fields are retained privately for staff. The public request cannot set tenant, requester ID, status, assignee, or attachments. The server supplies its own request-scoped identity and tenant, with forced PostgreSQL row security. Intake permits six writes per IP per minute and five new requests per email per hour. Identical retries reuse the original receipt and email job; changed content with the same key conflicts.

Private reads still require authentication and authorization. Legacy customer API reads require both requester ownership and tenant match; internal notes remain blocked by API checks and database policies. Explicit mode/tenant headers never grant access.

## Background processing

Jobs run asynchronously inside the backend after the HTTP server starts. There is no worker app, separate environment file, process, image or deployment to manage. PostgreSQL retains pending work and retry state. Job leases and maintenance locks coordinate multiple replicas of the same backend. Shutdown stops new cycles, drains active work, then closes database connections.

`BACKGROUND_JOBS_ENABLED=true` is the default. `BACKGROUND_INTERVAL_MS` controls polling (default 10000 ms); scheduled maintenance checks run once per minute. For isolated API tests, jobs can be disabled explicitly. The old `WORKER_INTERVAL_MS` setting is accepted as a compatibility fallback.

## Email

Set `RESEND_API_KEY` and a verified `EMAIL_FROM` in the backend environment. The backend background processor sends acknowledgments, reply/status notices, password-recovery codes and SLA alerts. Tickets remain saved if email fails. Failures are visible in the delivery queue and retried with backoff; jobs stop after eight failures. Delivery semantics are at least once with provider idempotency, not an unlimited exactly-once guarantee.

No email delivery has been tested with a real provider. Password recovery requires working email configuration. Web forms satisfy ticket intake; inbound email-to-ticket ingestion is not included.

Customers receive the actual staff reply text by email when delivery is configured; notifications never require them to sign in or open a private portal. Internal notes are never emailed. Staff can use the supplied phone/email for manual follow-up. The website does not provide anonymous ticket browsing or inbound email replies. Public request replies accept text; file uploads remain available for staff internal notes and legacy authenticated workflows.

## Attachments and antivirus

Configure a private S3-compatible bucket, region, optional endpoint and credentials in the backend environment. Set the public `STORAGE_ORIGIN` in the frontend environment to the bucket/endpoint origin used by signed browser uploads, so the content security policy permits those uploads. In a workload with an IAM role, leave static S3 credentials empty. Grant only the bucket/object operations the app needs. Configure bucket CORS for your exact support origin with `PUT` and `Content-Type`. Keep public bucket access disabled.

Uploads go to quarantine, are size/type checked, and are scanned before attachment. Clean bytes are copied to a separate content-hashed object key, so overwriting a still-valid quarantine upload cannot replace an already-approved download. Ticket downloads require authorization and return short-lived signed URLs with attachment disposition. Configure a short quarantine lifecycle policy and an organization-approved retention policy for clean objects and support records.

The backend includes a private bearer-authenticated scan endpoint at `/internal/scan`. Configure `SCAN_TOKEN` (at least 32 random characters), `CLAMD_HOST` and `CLAMD_PORT` for a maintained private `clamd` service. Leave `SCAN_URL` empty to let the backend use its own internal endpoint. No additional Node service or scanner command is required. The endpoint is not forwarded by the frontend proxy.

The integration speaks [ClamAV INSTREAM](https://docs.clamav.net/manual/Usage/ClamdProtocol.html). Keep antivirus signature updates enabled. Scanner failure produces no clean verdict; files remain unavailable and scanning is retried. An external trusted scanner can still be selected through `SCAN_URL` if it implements the same bearer-authenticated raw-byte endpoint returning `{ "clean": true|false }`.

Real bucket uploads and live antivirus scanning require configured infrastructure and have not been validated in this environment.

## Monitoring

Point an independent monitoring system at the real Hex services. The support app does not infer invoice-service health from its own process health.

`POST /api/public/monitoring` accepts:

```json
{
  "eventId": "a unique UUID",
  "componentId": "UUID from the status API",
  "status": "operational",
  "observedAt": "an ISO 8601 timestamp",
  "latencyMs": 120
}
```

Headers: `X-Monitor-Timestamp` is Unix time in seconds, and `X-Monitor-Signature` is the hexadecimal HMAC-SHA256 of `<timestamp>.<exact request body>`, signed with `MONITORING_SECRET`. Both receipt and observation must be within five minutes. Duplicate event IDs are ignored. Missing/stale observations show Unknown.

The displayed percentage is the proportion of **received checks** that were operational over 30 days; it is not a time-weighted uptime guarantee. Maintenance does not silently remove observations from the denominator. A separately hosted independent status mirror is recommended for visibility during an outage of this support deployment itself; this repository serves status through the support API.

## SLA behavior

Policies use a timezone, weekdays, hours, holidays and per-priority response/resolution budgets. Waiting for the customer saves the remaining resolution budget; replies resume it in business time. Waiting for internal investigation continues the resolution clock. Reopening a resolved request starts a new resolution budget and preserves its original first-response timestamp. Priority changes preserve existing deadlines. SLA alerts are recorded once per ticket/target and sent to active managers/admins. Reports show elapsed calendar-minute averages and label that measurement.

## Validate and deploy

```bash
pnpm check
pnpm test
pnpm build
```

Integration tests deliberately restrict destructive fixture setup to the disposable local PostgreSQL instance at port 55438. They use a non-superuser runtime role, real Mesob sessions, and row-security policies. See `docs/testing.md`. Do not point integration tests at Neon or any production database.

The production frontend runs independently and serves the built SPA. It streams `/api` requests to `API_PROXY_TARGET`, preserving same-origin cookies and SSE. The API serves JSON only. Start both from the root with `pnpm start`, or run each service separately:

```bash
pnpm start:api
pnpm start:web
```

Each app has its own Dockerfile, built with the repository root as context:

```bash
docker build -f apps/back-end/support/Dockerfile -t hex-support-api .
docker build -f apps/front-end/support/Dockerfile -t hex-support-web .
```

The frontend image contains only its built assets and Node static/proxy server. The backend and frontend have independent images and build outputs. Kubernetes ingress targets the frontend service, which proxies to the internal API service. The backend image includes its scheduler and internal scanner endpoint. Runtime commands in containers read injected environment variables rather than `.env`. Kubernetes examples are in `deploy/k8s`; replace image/domain placeholders, create TLS and environment Secrets, and apply reviewed schema changes before rollout. Use a restricted application database role; do not run the service with the Neon owner/superuser role. Schema-owner credentials belong only in the schema administration process.

Set production `APP_URL` to the exact HTTPS origin. Mutation requests enforce it. Set `TRUST_PROXY=true` only behind a trusted proxy that overwrites incoming forwarding headers, and configure the frontend and API consistently. The frontend otherwise replaces client-provided forwarding addresses with its socket peer. SSE requires disabled proxy buffering and a read timeout above 55 seconds. HTTP readiness checks require the support schema to exist.

Back up support data, IAM if standalone, and private objects. Keep provider-supported point-in-time recovery enabled and perform a restore rehearsal before live use. Production settings, support hours, staffing and legal retention periods must be supplied by the operator.

## Verification boundary

The current checkout has passed TypeScript, a production build, 15 unit tests, 37 PostgreSQL-backed workflow tests, and headless Chrome checks of public submission, the single staff login, company/contact visibility and reply persistence. The public form was checked at desktop width and a 390px mobile viewport with no horizontal overflow. The local `hex_support` database has the additive public-intake migration; existing record counts were preserved. No Neon connection or live deployment has been performed. Real email, object storage, antivirus, externally sourced monitoring and physical-device testing still require the corresponding infrastructure and validation. Nothing in this repository by itself establishes accreditation or measured response-time compliance.
