import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { renderTagManager } from './scripts/tag-manager.mjs';
import { publicApi } from './src/lib/public-page-data';
import {
  isPublicPath,
  metadataHtml,
  pageMetadata,
  robotsText,
  type SitemapArticle,
  sitemapXml,
  siteOrigin,
} from './src/lib/seo';

const require = createRequire(import.meta.url);
const mesobDist = path.dirname(require.resolve('@mesob/ui'));
const appDirectory = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig(({ mode, isSsrBuild }) => {
  const local = loadEnv(mode, appDirectory, '');
  const origin = siteOrigin(process.env.SITE_URL || local.SITE_URL || '');
  const indexing =
    (process.env.SEO_INDEXING_ENABLED || local.SEO_INDEXING_ENABLED) !==
    'false';
  const apiTarget =
    process.env.API_PROXY_TARGET ||
    local.API_PROXY_TARGET ||
    'http://127.0.0.1:4180';
  return {
    root: fileURLToPath(new URL('.', import.meta.url)),
    envDir: appDirectory,
    plugins: [
      {
        name: 'local-admin-preview',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use(async (request, response, next) => {
            if (request.url?.split('?')[0] !== '/admin-preview') {
              next();
              return;
            }
            try {
              const html = await server.transformIndexHtml(
                '/admin-preview',
                '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Admin preview | Addissystems</title></head><body style="margin:0;background:#fff"><div id="root"></div><script type="module" src="/src/features/cms/admin-preview.tsx"></script></body></html>',
              );
              response
                .writeHead(200, {
                  'content-type': 'text/html; charset=utf-8',
                  'cache-control': 'no-store',
                })
                .end(html);
            } catch (error) {
              next(error);
            }
          });
        },
      },
      {
        name: 'public-seo-development',
        apply: 'serve',
        transformIndexHtml: {
          order: 'pre',
          handler(html, context) {
            const url = new URL(
              context.originalUrl || context.path,
              'http://localhost',
            );
            const pageHtml = html.replace(
              /<!--seo-head-start-->[\s\S]*?<!--seo-head-end-->/,
              `${metadataHtml(pageMetadata(url, origin, indexing), origin)}<meta name="seo-indexing" content="${Boolean(origin && indexing)}">`,
            );
            return renderTagManager(pageHtml, isPublicPath(url.pathname));
          },
        },
        configureServer(server) {
          server.middlewares.use(async (request, response, next) => {
            const pathname = new URL(request.url || '/', 'http://localhost')
              .pathname;
            if (!['/robots.txt', '/sitemap.xml'].includes(pathname)) {
              next();
              return;
            }
            if (!['GET', 'HEAD'].includes(request.method || '')) {
              response.writeHead(405, { allow: 'GET, HEAD' }).end();
              return;
            }
            try {
              if (pathname === '/sitemap.xml' && (!origin || !indexing)) {
                response.writeHead(404).end();
                return;
              }
              const body =
                pathname === '/robots.txt'
                  ? robotsText(origin, indexing)
                  : sitemapXml(
                      origin,
                      await publicApi<SitemapArticle[]>(
                        apiTarget,
                        '/public/sitemap',
                      ),
                      await publicApi<SitemapArticle[]>(
                        apiTarget,
                        '/public/blog-sitemap',
                      ),
                      await publicApi(apiTarget, '/public/cms/website'),
                    );
              response
                .writeHead(200, {
                  'content-type':
                    pathname === '/robots.txt'
                      ? 'text/plain; charset=utf-8'
                      : 'application/xml; charset=utf-8',
                })
                .end(request.method === 'HEAD' ? undefined : body);
            } catch {
              response.writeHead(503, { 'retry-after': '60' }).end();
            }
          });
        },
      },
      tanstackRouter({
        target: 'react',
        routeFileIgnorePattern: ' - Copy(?:\\.|$)',
        autoCodeSplitting: !isSsrBuild,
        semicolons: true,
        quoteStyle: 'single',
      }),
      tailwindcss(),
      react(),
    ],
    resolve: {
      alias: [
        {
          find: '@mesob/ui/components',
          replacement: path.join(mesobDist, 'components.js'),
        },
        {
          find: '@mesob/ui/providers',
          replacement: path.join(mesobDist, 'providers.js'),
        },
        {
          find: '@mesob/ui/styles/themes.css',
          replacement: path.resolve(mesobDist, '../src/styles/themes.css'),
        },
        {
          find: /^@mesob\/ui\/lib\/(.+)$/,
          replacement: `${mesobDist}/lib/$1.js`,
        },
      ],
      dedupe: [
        'react',
        'react-dom',
        '@mesob/ui',
        '@mesob/common',
        '@tanstack/react-query',
      ],
    },
    server: {
      host: '127.0.0.1',
      port: Number(process.env.PORT || local.PORT || 4175),
      strictPort: true,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
    ssr: { noExternal: true },
    build: isSsrBuild
      ? { outDir: 'dist/server', emptyOutDir: false, copyPublicDir: false }
      : { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1200 },
  };
});
