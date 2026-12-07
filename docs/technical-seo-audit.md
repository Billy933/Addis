# Technical SEO and speed audit

Date: 2026-12-02. Project: `C:\Users\belay\Desktop\hex-support\hex-support`.

## Overall assessment

The local production application has functioning technical SEO foundations.
Public HTML, canonical URLs, robots policy, sitemap entries, structured data,
redirects, missing-page behavior and the LLM directory passed the checks below.
Production indexing and real-user speed remain unverified. The deployment
manifest is configured as a development deployment, with an empty `SITE_URL`;
using that configuration unchanged prevents indexing intentionally.

## Scope and evidence

- Built the client and SSR bundles successfully.
- All six frontend tests passed, including production HTTP tests for published
  English/Amharic content, unpublished/missing pages, API outages, metadata,
  crawler policy, sitemap and `llms.txt` GET/HEAD responses.
- Started the actual production frontend server temporarily with a synthetic,
  empty public-content API and `siteUrl=https://www.addissystems.et`.
  This is a local test configuration, not proof of the live site's configuration.
- Verified 12 endpoint behaviors, all five static sitemap URLs, and 19 initial
  HTML asset URLs. Raw results: [technical-seo-audit-results.json](technical-seo-audit-results.json).
- Live requests through the web tool to the candidate public domain and the
  development ingress domain could not be completed. No conclusion about a
  public outage, live robots policy or real rankings can be drawn from this.
- Browser performance profiling did not complete in this environment. No
  Lighthouse score, field Core Web Vitals, mobile layout result or browser
  interaction measurements are claimed.

## Checks

| Area | Finding | Status |
| --- | --- | --- |
| Public rendering | Home, contact, help, guides and FAQ contain initial rendered HTML, one title and one H1 | Pass locally |
| Titles and descriptions | Unique page titles; main public descriptions measured 115–150 characters | Pass locally |
| Canonicals | Sitemap entries match their self-canonical URLs; tracking parameters excluded | Pass locally |
| robots.txt | HTTP 200, text/plain; allows public crawling and blocks `/api/` when indexing is configured; includes sitemap URL | Pass locally |
| Indexing safeguards | Unconfigured/staging origin blocks crawling, uses noindex and disables sitemap | Pass in tests; production configuration required |
| Sitemap | XML HTTP 200; five canonical static URLs, all indexable HTTP 200; published English/Amharic article entries verified in tests | Pass locally |
| Private and missing pages | Staff pages noindex; missing pages HTTP 404/noindex; private content excluded from sitemap | Pass locally |
| Redirects | `/help/` and `/index.html` redirect with 308; legacy route behavior covered by tests | Pass locally |
| Structured data | Valid JSON in SSR HTML: Organization, WebSite, WebPage, ContactPage, CollectionPage and BreadcrumbList as appropriate; Article verified in tests | Pass syntax/content checks; not a rich-result eligibility guarantee |
| Internal links | Homepage section links resolve; sitemap routes return 200 | Pass for tested links |
| Assets | All 19 initial HTML local asset URLs return 200; hashed assets have one-year immutable caching | Pass locally |
| Images | Hero has explicit dimensions and high fetch priority; product-tour and partner images are lazy loaded | Pass source checks; hero optimized |
| LLM directory | HTTP 200 and correct text/plain content; nine public links; referenced homepage sections exist | Pass locally; production domain confirmation pending |
| Response compression | Local Node origin sends JS/CSS without Content-Encoding even when gzip/br is requested | Needs hosting/CDN configuration or origin implementation |
| Bundle weight | Largest shared JS is 1,209,792 bytes; main CSS is 428,732 bytes before HTTP compression | Needs improvement |
| Type checking | `tsc --noEmit` reports 43 errors, including backup files, route copies and untyped handlers | Needs cleanup; builds and runtime tests still pass |
| Real-world speed and live index status | No field/Lighthouse/Search Console data available | Not verified |

The JSON-LD findings come from the actual generated server HTML, rather than a
web reader that may strip scripts. This does not replace Google's Rich Results
Test or establish eligibility for any specific search enhancement.

## Changes completed

1. Re-encoded the opaque banner artwork as a quality-90 JPEG at the same
   1942 × 809 dimensions. The PNG remains as the source original. The original
   is 1,568,766 bytes; the served JPEG is 144,248 bytes: **90.8% smaller**.
   Visually inspected the output and rebuilt the client and SSR bundles.
2. Added `routeFileIgnorePattern` to both Vite's router configuration and the
   standalone route generator so files named ` - Copy` do not generate duplicate
   routes. Confirmed the generated route tree excludes them. Backup files still
   exist in source and contribute to the separate type-checking errors.
3. Retained the improved `llms.txt` directory from the preceding review and
   verified that the production server serves the exact source content.

## Speed findings and priorities

The largest shared JS bundle is approximately 1.21 MB raw / 371 KB estimated
gzip. Main CSS is approximately 429 KB raw / 55 KB estimated gzip. The main entry
JS is approximately 265 KB raw / 83 KB estimated gzip. These gzip numbers are
calculated estimates, not observed compressed transfers. The local production
origin returned uncompressed responses. A production proxy may add compression;
its configuration could not be checked.

1. Enable and verify gzip/Brotli at the production ingress or CDN for JS, CSS,
   HTML, XML and text. Preserve existing cache-control and private-response rules.
2. Reduce public-page shared UI dependencies and keep staff/editor functionality
   outside the homepage's critical path. Route splitting already exists, but
   shared components/providers still create a substantial initial JS dependency.
3. Review broad Tailwind/UI-library CSS generation and unused styles without
   dropping classes required by staff pages or interactive states.
4. Measure LCP, INP and CLS on the real deployment using field data and a mobile
   browser audit. Local HTTP response times against the empty fixture API are
   not production TTFB or Core Web Vitals results.
5. Note the homepage waits for its optional FAQ API request before SSR, up to
   the configured three-second timeout. A slow support backend can delay the
   first HTML response even though homepage outage fallback works. Profile this
   on deployment before changing freshness/caching behavior.

Google's good Core Web Vitals thresholds are LCP ≤ 2.5 s, INP ≤ 200 ms and
CLS ≤ 0.1 at the 75th percentile. None of these were measured in this audit.

## Production indexing priorities

1. Confirm the real public domain. `llms.txt` currently links to
   `https://www.addissystems.et`; the checked-in ingress uses
   `hex-support-dev.hexerp.et` and the frontend manifest leaves `SITE_URL` blank.
   Keep staging non-indexable. Configure the production origin deliberately.
2. Deploy the Node production frontend with its SSR bundle, not only static
   Vite preview files. The preview at port 4175 is for visual review and is not
   evidence of production SEO behavior.
3. Verify live HTTPS, host canonical redirects, robots, sitemap, LLM links and
   CDN/WAF access for search crawlers. The existing wildcard policy covers
   search bots when production indexing is enabled; a separate permissive AI
   group is unnecessary and could accidentally override path restrictions.
4. Submit the sitemap and inspect pages in Google Search Console and Bing
   Webmaster Tools. This audit had no access to either account.
5. Consider reciprocal language annotations for genuinely equivalent English
   and Amharic published content after confirming translation availability.

## Keyword and content findings

The homepage title already targets **E-invoicing Software in Ethiopia**. The
visible headline is brand-led, with e-invoicing described in the label and lead.
The About paragraph contains the user-approved city coverage, including Dire
Dawa, Adama, Jigjiga and Asosa.

Recommended keyword groups:

- Primary: **e-invoice provider in Ethiopia**, **e-invoicing software Ethiopia**,
  **electronic invoice provider Ethiopia**.
- Commercial: **e-invoicing software pricing Ethiopia**, ERP/POS e-invoicing
  integration terms supported by the actual product.
- Local: provider/software searches for cities actually served. Keep the About
  text natural; do not repeat city lists across the page or create cloned pages.
- Informational: useful published guidance on choosing a provider, onboarding,
  supported integrations, support and plan selection.

A possible next copy change is an explicit, natural provider sentence in the
homepage lead. It is a recommendation, not an indexability failure. No homepage
headline, compliance claim or metadata was changed during this audit.
Search volumes, difficulty, ranking positions and citation frequency remain
unmeasured. See [einvoice-keywords.md](einvoice-keywords.md) for the search review.

## AI search limitations

`llms.txt` is supplementary, not a promise of ranking or AI references. Google
requires no special AI text file for AI Overviews or AI Mode. OpenAI's
OAI-SearchBot controls ChatGPT search discovery independently of GPTBot's
training purpose. Accessible, helpful and indexable pages, accurate business
information and corroborating public evidence are more important than this
directory alone.

## References

- [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [Google AI search guidance](https://developers.google.com/search/docs/appearance/ai-features)
- [Google/Web.dev Core Web Vitals](https://web.dev/articles/vitals)
- [OpenAI crawler documentation](https://developers.openai.com/api/docs/bots)
- [Google doorway-abuse policy](https://developers.google.com/search/docs/essentials/spam-policies#doorway-abuse)
