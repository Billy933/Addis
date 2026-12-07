# Website CMS and blog

The staff workspace includes **Website CMS** at `/internal/cms`. Existing `editor`, `manager` and `admin` staff accounts can edit and publish. Support agents cannot access the CMS API. Help articles and FAQs keep their existing editor at `/internal/knowledge`; service updates keep their existing editor at `/internal/status`.

## Enable locally

On a fresh Windows PostgreSQL installation, run this from the project root to create an isolated local database, generate the backend configuration, apply the schemas and create your first CMS admin:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-cms-windows.ps1
```

It prompts privately for the installation's `postgres` password and a new CMS password, plus the admin email. It uses only `hex_cms_local` on `127.0.0.1:5432`, creates separate schema-owner/application roles, and refuses to replace unrelated configuration or adopt existing databases. Passwords are not printed. The backend `.env` is ignored by version control. On a retry, existing admin passwords are preserved. After it succeeds, run `npx.cmd pnpm@10.20.0 dev:api`, keep the website preview running, and open `/internal/sign-in`.

For an existing backend installation, use the manual steps below with its existing PostgreSQL connection and staff accounts. The frontend preview alone cannot save content or authenticate staff.

From the repository root, apply the additive migration:

```powershell
npx.cmd pnpm@10.20.0 db:apply
```

This runs versioned migrations, including `005-website-cms.sql`. It does not reset content or initialize IAM. A configured `DATABASE_URL`, and `MIGRATION_DATABASE_URL` when using a separate schema owner, are required. Deployments with restricted application roles must grant the application role access to the new CMS tables and sequences using their existing migration/grant process.

In one terminal, start the backend with the browser origin used by the preview:

```powershell
$env:APP_URL='http://127.0.0.1:3210'
npx.cmd pnpm@10.20.0 dev:api
```

In another terminal, start the website:

```powershell
npx.cmd pnpm@10.20.0 --filter @hex-support/web dev --host 127.0.0.1 --port 3210
```

Open `http://127.0.0.1:3210/internal/sign-in`, sign in with an existing staff account, then choose **Website CMS**. Set `SITE_URL` for production canonical URLs and indexing; see `seo.md`.

## Editing the website

Choose **Website → Edit website**. Content fields are grouped by home page, product tour, plans, partners, contact, help pages, branding, navigation/footer and blog introduction. Search within a group to locate copy. Edit banner/product images, alternative text, links, buttons, plan copy and H1–H6 tags. Fields retain their original defaults until changed; **Reset to original** removes an override.

Choose **Page SEO** to edit the title, description, optional keywords, sharing image, canonical override and noindex setting. Additional meta tags support verification, author and other sharing tags; standard SEO tags use their dedicated fields. Add an existing public page path to manage an individual help article's SEO. Blank fields use the existing automatic metadata. Staff pages stay noindex. Blog posts have their own SEO panel. These settings produce escaped metadata and structured data in the initial production HTML, as well as browser navigation updates.

**Save draft** keeps changes private. **Preview draft** shows the draft home page, contact page or help center with the draft navigation and footer. **Publish** copies the draft to a public snapshot. Public APIs never expose drafts or revision history. Published changes appear on the next server-rendered request; reload an already-open public page to see newly published content. Saving another draft preserves the current published snapshot.

Revision history can load earlier content into a draft. Review it and publish to restore that version. A concurrent edit returns a conflict instead of overwriting another editor's version; reopen the document to load the current version.

## Images

Upload PNG, JPEG, WebP or GIF images up to 5 MB in **Image library**, or use **Choose image** next to an image field. Files are stored in PostgreSQL and served from stable `/api/public/cms/media/:id` URLs. Include these tables in database backups. Uploaded library images are public assets, including images not yet referenced by a published page. SVG and executable documents are not accepted. Site paths and HTTPS image URLs are also supported.

## Blog publishing

Choose **Blog posts → New blog post**. Enter a title, URL slug, language, author, category, summary and optional cover image/alternative text. The title is the article's H1. Add paragraphs, H2–H6 headings, images, lists, quotes and buttons with the block editor. Move blocks up/down to reorder them. The editor stores structured content and renders text safely rather than accepting executable HTML.

English and Amharic posts are supported. Their public URLs are `/blog/:slug` and `/blog/:slug?locale=am`. Each language has its own draft/publication. The public listing is `/blog`; only published posts appear. **Unpublish** removes a post from the public listing, detail route and sitemap while preserving its draft and history. Changing a published slug changes its public URL; this release does not create redirects from the old slug.

Blog metadata includes Open Graph/Twitter tags and BlogPosting structured data. Published, indexable posts enter `/sitemap.xml`; noindex posts stay out. Website noindex overrides also exclude configured paths from the sitemap.

## Extending editable content

Website fields have stable IDs in `src/features/cms/field-catalog.ts`. Public components read overrides through `useCms`, `useCmsData` and `CmsHeading`. Register new fields there when adding new website sections. Existing behavior such as form validation, staff permissions and operational data stays in application code; this is a content editor, not a source-code editor.

## Validation

Run the project type checks and build. CMS contract/rendering tests are `tests/cms.test.ts` and `apps/front-end/support/tests/cms.test.tsx`. The disposable PostgreSQL integration suite includes staff authorization, draft isolation, stale-version conflicts, publishing/unpublishing, revision recovery and image validation/serving. Its existing guard restricts it to the disposable localhost PostgreSQL instance on port 55438; never point it at a real database.
