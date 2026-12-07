# Hex Support chat handoff

Prepared 2026-11-02 for continuing in the user's “Build website support” chat. Keep the current Hex project chat focused on the main Hex application. This file transfers working context; it does not move original chat messages.

## Workspace and Git

- Work in `/home/chala/Desktop/work/hex_dev/hex-support`.
- Main Hex source reference: `/home/chala/Desktop/work/hex_dev/hex`. Treat it as read-only unless the user explicitly requests Hex changes.
- Support repository: `https://gitlab.addissystems.et/hex/hex-support.git`.
- Support branch `main`, HEAD `0c20a94`, tracking `origin/main` at handoff. The chatbot, Groq integration and knowledge work described below remain uncommitted. Inspect `git status` before editing or committing; preserve all pending work.
- Earlier commits: `4d34182 feat: add hex support application`, `10849ba chore: remove archived prototype`, `0c20a94 chore: merge gitlab initial repository history`.
- The prototype was intentionally removed. Do not restore it.
- Main Hex checkout was clean on `docker-deploy` at handoff.

## Application

Two applications: Hono backend at port 4180 and React/Vite/TanStack frontend at port 4175. Use existing Mesob UI components. Shared validation is in `packages/contracts/index.ts`. PostgreSQL support tables and staff IAM are configured separately from Hex financial-document operations. Customers can submit public support requests without signing in; staff use the agent console.

Read `README.md` for setup, routing, database and deployment details. Secrets belong in the existing private backend `.env`, never in frontend variables or Git. No secret values are included in this handoff.

## Ask Hex UI and Groq

Implemented public Ask Hex launcher/dialog with suggested topics, conversation history, English/Amharic guide selection, loading/cancel/retry, new conversation, article source cards and contact-support fallback. The fallback prefills the latest question as the support request subject.

Frontend files:

- `apps/front-end/support/src/features/assistant/ask-hex.tsx`
- `apps/front-end/support/src/features/assistant/use-knowledge-assistant.ts`
- `apps/front-end/support/src/features/assistant/assistant.css`
- Integration changes in `site-layout.tsx`, `knowledge-page.tsx` and `new-ticket-page.tsx`.

Backend files:

- `apps/back-end/support/src/modules/assistant/assistant.route.ts`
- `apps/back-end/support/src/modules/assistant/assistant.service.ts`
- `apps/back-end/support/src/modules/assistant/retrieval.ts`
- Environment, route registration, middleware, OpenAPI and shared-contract changes.

Public endpoint: `POST /api/public/assistant/answers`. Input is a 3-200 character question, `en`/`am` locale and up to four previous questions. Retrieval ranks up to three published article excerpts. Published snapshots remain available during draft edits; unpublished and archived content is excluded. No private tickets, customer financial records, staff notes or credentials enter retrieval.

Groq uses server-side native fetch and structured output with validated source IDs. Default model: `openai/gpt-oss-20b`. The user's key was configured and validated during this work; do not print it. Defaults include a 20-second timeout, 1,536 completion-token cap, six public requests per IP per minute and 200 provider attempts per UTC day shared through the existing database. Missing configuration, provider errors, limits or unsupported answers return guide cards. No new SDK dependency or database migration was added.

Important observed limitation: the model produced incorrect Amharic instructions despite citing the right article. Amharic answers now must quote a passage verbatim from a cited excerpt after whitespace normalization. Unsupported paraphrases return guide cards. English generation keeps the existing grounded-answer behavior. Do not claim general Amharic generation quality is verified.

Read `docs/ai-assistant-plan.md` and `docs/agent-notes.md` for configuration and this limitation.

## Article fixes already made

- Public guide search failed with PostgreSQL `operator does not exist: text ->> unknown`. Wrapped JSON text fields in `coalesce` before concatenation in `knowledge.route.ts`. Read-only SQL and the running public search endpoint then passed with HTTP 200.
- Save article did nothing because Mesob Button defaults to `type="button"`. Added explicit `type="submit"`, saving feedback, category cache invalidation and a guard that removes the stray `0` from empty revision history.

## Knowledge catalogue and completed import

The user requested substantial client knowledge derived from the main Hex source. Added and published **66 new articles: 54 English and 12 Amharic** in the configured support database. The six existing articles, including staff edits, were preserved. A second import inserted zero and preserved all 66 imported guides.

Coverage: invoice/POS creation, buyer types and walk-in customers, sellers, inventory, software tax behavior, invoice collection, partial/pending payments, supplier withholding, bill references, credit/debit notes, cancellation, verification, printing, public links, roles, account access, activity logs, API integration and troubleshooting.

Files:

- `docs/knowledge/hex-guides.json`: authored article content and internal source provenance.
- `docs/knowledge/README.md`: import behavior and limitations.
- `scripts/knowledge-catalog.ts`: content, provenance and credential-pattern validation.
- `scripts/import-hex-knowledge.ts`: transactional insert-only importer with revision/audit entries.
- `tests/knowledge-catalog.test.ts`.
- Root and backend `package.json` expose `knowledge:import`.

Commands from `hex-support`:

```bash
pnpm knowledge:import
pnpm knowledge:import --publish
```

The first validates only. The second inserts missing articles as published. It never overwrites an existing `(slug, locale)` record, including staff edits. Source provenance is excluded from public article bodies and provider excerpts. It creates no fiscal documents and sends no email or SMS. Another deployment needs this content imported into its own support database; local import does not deploy the application.

Catalogue evidence: main Hex source commit `09042dab6569ac11f0bff72f1e63761e8300315d`, 47 source files with SHA-256 hashes, reviewed 2026-11-02. Tax descriptions explain inspected software behavior, not legal certification. Recheck source and deployment versions before updating instructions.

## Verification already completed

- Biome passed on touched source files.
- 11 focused tests passed:

  ```bash
  node --import tsx --test tests/knowledge-catalog.test.ts tests/assistant.test.ts tests/assistant-http.test.ts
  ```

- Real database retrieval found the intended article among the top three for 16/16 representative English/Amharic questions.
- Public English and Amharic article search returned HTTP 200.
- Live English Groq answers for invoice creation and disabled payment registration cited the appropriate new guides.
- An unrelated cake-recipe question returned no public matches.
- A live Amharic response failed the source-quote guard and safely returned guide cards after the inaccurate paraphrase was observed.
- Source hashes matched all 47 referenced Hex files. Existing article checksums were unchanged after import.
- Static React Doctor review earlier reported zero errors and four advisories across pending frontend changes. Do not describe it as a typecheck or browser verification.
- No full typecheck, build or browser/Playwright verification was run for this work. No dev server was auto-started.

## Working rules and next action

Use Mesob UI first. Keep responses concise and use conventional commits when requested. Do not commit, push, deploy, restart services or publish additional material merely because this handoff exists. Ask the user what they want to do next if they have not supplied another task.

Run Biome on touched files after code changes. Full typechecks, builds and browser/Playwright checks require an explicit user request. Never point destructive integration tests at the configured support or Hex database; see `docs/testing.md` for disposable-test requirements. Do not re-import or rewrite already completed work unnecessarily.

The next chat should read this file, inspect the current support working tree, and continue the user's next Hex Support request. Keep main Hex changes in the main Hex chat.
