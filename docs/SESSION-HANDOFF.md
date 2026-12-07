# Saved project checkpoint

Working folder: `C:\Users\belay\Desktop\hex-support\hex-support`

## Current state

- Recovered missing frontend source and assets from the previous OneDrive copy;
  compared the recovered source with the Telegram Downloads original.
- Homepage has the recovered banner and seven scrolling partner logos from
  `LOGOS`. Pause controls, hover-to-pause and logo card backgrounds are removed.
- City coverage appears in About, including Jigjiga in the Somali Region and
  Asosa. The separate coverage strip below the banner was removed.
- Footer headline/CTA block was removed; navigation and contact columns remain.
- Banner uses the optimized 144 KB JPEG. The original PNG is preserved.
- Updated `llms.txt`, SEO documentation and keyword recommendations.
- Both route generators ignore migration files named ` - Copy`.

## Validation at this checkpoint

- Client and SSR builds pass.
- All six frontend tests pass.
- Production-server SEO audit checked 12 endpoint behaviors, five static sitemap
  URLs and 19 initial HTML assets using a local synthetic public API.
- Type checking still reports 43 errors, including migration backups and
  untyped event handlers. These are documented, not resolved.
- Browser profiling did not complete. No Lighthouse or Core Web Vitals score is
  claimed. Live domain, CDN settings, index status and rankings remain unverified.

See [technical-seo-audit.md](technical-seo-audit.md),
[technical-seo-audit-results.json](technical-seo-audit-results.json),
[einvoice-keywords.md](einvoice-keywords.md) and [seo.md](seo.md).

## Preview and next session

The current visual preview is `http://127.0.0.1:4175/`. It uses Vite's built
preview files; it is not the Node production SSR server.

Standard setup uses the pinned `pnpm@10.20.0` package manager:

```powershell
pnpm install --frozen-lockfile
pnpm dev:web
```

The current restricted session used `.cache/node-compat.cjs` as a temporary
workaround for a Windows account lookup error in tooling. The built preview can
be started from the project root with:

```powershell
node --require ./.cache/node-compat.cjs apps/front-end/support/node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4175 --strictPort
```

For production, configure the real `SITE_URL`, confirm `llms.txt` uses the same
origin, keep staging non-indexable, build both client and SSR bundles, and deploy
the Node frontend. The checked-in deployment manifest currently has a blank
`SITE_URL` and a development ingress hostname.

## Backup scope

The dated backup contains project source, configuration, assets, `LOGOS`,
documentation, local skill files, the temporary launcher workaround and recovered
route backups. Dependencies, build output, browser profiles, tool caches, logs
and environment-secret files are excluded. Reinstall dependencies and rebuild
when restoring elsewhere. The original project files remain in place.

This Desktop folder has no `.git` repository. This checkpoint is a local file
backup, not a Git commit or remote deployment.
