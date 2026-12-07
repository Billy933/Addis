# Website SEO

The existing React/TanStack frontend now returns public page content and page-specific metadata in its initial HTML through the production frontend server. Hono remains the backend. Public articles and FAQ answers come from the existing published-content API; drafts, private revisions, staff sessions and tickets never enter the SEO renderer or sitemap.

## Configure the public domain

Set these values in `apps/front-end/support/.env` or the frontend container environment:

```dotenv
SITE_URL=https://your-public-domain.example
SEO_INDEXING_ENABLED=true
```

`SITE_URL` must be an HTTP(S) origin with no path, query, credentials or fragment. It controls canonical URLs, social preview URLs, structured data and the sitemap. It is read at runtime in production, so changing the domain needs a frontend restart. `APP_URL` is an optional fallback for deployments that already supply that value to the frontend. Keep the backend's `APP_URL` equal to the same public origin so existing form-origin and authentication checks continue to work.

Without a configured origin, HTML uses `noindex` and the sitemap is disabled. For a staging deployment, set `SEO_INDEXING_ENABLED=false` even if a domain is configured. The development server also serves metadata, `/robots.txt` and `/sitemap.xml`; full initial-HTML rendering runs through `pnpm build` and `pnpm start:web`, rather than Vite's development or preview server. Deploy the frontend Node server/container, not only its static `dist` files.

## Included behavior

- Unique titles and descriptions for the product site, contact page, help center, guides/FAQ and individual published articles. Client navigation updates the same metadata.
- Canonical URLs use the configured domain and omit tracking and contact-plan parameters. FAQ view and Amharic article URLs retain their content selectors. Filtered knowledge searches use `noindex, follow`.
- Open Graph and Twitter sharing metadata use the e-invoice landing-page preview at `/brand/social-preview.jpg`.
- Organization, WebSite, page/article and breadcrumb JSON-LD describe existing visible content. No ratings, prices, customer claims or search-feature eligibility are invented.
- `/sitemap.xml` includes the public entry pages and published English/Amharic article URLs. Article `lastmod` comes from the published snapshot timestamp. Drafts and archived entries are excluded. The current single sitemap supports 49,990 article URLs; larger catalogs return an explicit error until sitemap pagination is added.
- `/robots.txt` advertises the sitemap. Internal pages are deliberately crawlable so compliant crawlers can read their `noindex` metadata and `X-Robots-Tag` header; password and role checks protect staff data. API responses also send `noindex` headers. Customer request forms and the status page are excluded from the sitemap and indexing.
- Legacy staff/customer routes use HTTP redirects. Missing pages and unpublished articles return HTTP 404. Public content outages return 503 with Retry-After rather than an indexable empty page. The product site remains available if the support API is down.
- Initial public HTML contains the same React page content and published query snapshots used by the browser. FAQ accordion answers stay in the document while collapsed. The browser mounts the interactive app from those snapshots, and the chat dialog loads after mount because it requires browser viewport APIs.

Public content requests have a three-second upstream timeout and never forward visitor cookies or staff headers. HTML is not shared-cached, so unpublished articles are not retained as stale HTML. Sitemap XML may be cached for 60 seconds. The server bundle under `dist/server` is not served as a public asset.

## Verify after deployment

### AI search discovery

`apps/front-end/support/public/llms.txt` is a public Markdown directory of the
homepage, product sections, plans, service coverage and published help resources.
Keep its descriptions aligned with visible page content. Its absolute links
currently use `https://www.addissystems.et`; confirm that this is the production
canonical origin before deployment, and update the links if the origin changes.

The file is supplementary: it does not guarantee indexing, rankings or AI
citations. Google does not require an AI-specific text file for AI Overviews or
AI Mode. Crawlable, indexable public content remains the priority. OpenAI's
`OAI-SearchBot` controls search discovery independently of the `GPTBot` training
crawler. The existing wildcard robots policy allows public crawling only when
`SITE_URL` is configured and `SEO_INDEXING_ENABLED` is enabled, while disallowing
`/api/`. Check production CDN/WAF rules separately; this repository cannot verify
those settings.

References: [Google AI features](https://developers.google.com/search/docs/appearance/ai-features)
and [OpenAI crawler documentation](https://developers.openai.com/api/docs/bots).

### Deployment checks

1. Rebuild and start both applications using `pnpm build` and `pnpm start`.
2. Fetch `/`, `/help`, `/knowledge?view=faq` and a published `/articles/<slug>` URL. Their HTML should already contain the headings and published answers, plus one title, description and canonical URL.
3. Check `/robots.txt`, `/sitemap.xml` and the social image. Confirm the URLs use the real public domain and include no staff or customer ticket URLs.
4. Confirm `/internal/sign-in` sends `X-Robots-Tag: noindex, follow`, and that a missing article returns 404.
5. Verify domain ownership in Google Search Console, submit `/sitemap.xml`, and inspect a public page using URL Inspection. Search Console access, indexing and live search appearance require verification on the deployed domain.

Implementation guidance: [Google JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics), [canonical URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), [sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap), and [robots.txt limitations](https://developers.google.com/search/docs/crawling-indexing/robots/intro).
