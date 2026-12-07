import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer, request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderTagManager } from './scripts/tag-manager.mjs';

function contentSecurityPolicy(storageOrigin, nonce = '') {
  const script = nonce
    ? ` 'nonce-${nonce}' https://www.googletagmanager.com`
    : '';
  const images = nonce
    ? ' https://www.googletagmanager.com https://*.google-analytics.com'
    : '';
  const connections = nonce
    ? ' https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com'
    : '';
  return `default-src 'self'; script-src 'self'${script}; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:${images}; connect-src 'self' ${storageOrigin}${connections}; frame-src 'self'${nonce ? ' https://www.googletagmanager.com' : ''}; object-src 'none'; frame-ancestors 'none'; base-uri 'self'`;
}

export async function createFrontendServer({
  directory = fileURLToPath(new URL('./dist/', import.meta.url)),
  upstreamUrl = process.env.API_PROXY_TARGET || 'http://127.0.0.1:4180',
  siteUrl = process.env.SITE_URL || process.env.APP_URL || '',
  indexing = process.env.SEO_INDEXING_ENABLED !== 'false',
  renderer,
} = {}) {
  const seo = renderer || (await import('./dist/server/entry-server.js'));
  const origin = seo.siteOrigin(siteUrl);
  const template = await readFile(path.join(directory, 'index.html'), 'utf8');
  const upstream = new URL(upstreamUrl);
  if (
    !['http:', 'https:'].includes(upstream.protocol) ||
    upstream.pathname !== '/' ||
    upstream.search ||
    upstream.hash ||
    upstream.username ||
    upstream.password
  ) {
    throw new Error('API_PROXY_TARGET must be an HTTP(S) origin');
  }
  const storageOrigin = process.env.STORAGE_ORIGIN
    ? new URL(process.env.STORAGE_ORIGIN).origin
    : '';
  const types = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.txt': 'text/plain',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
  };
  return createServer(async (request, response) => {
    const send = (status, type, body, headers = {}) => {
      response.writeHead(status, {
        'content-type': `${type}; charset=utf-8`,
        'content-length': Buffer.byteLength(body),
        ...headers,
      });
      response.end(request.method === 'HEAD' ? undefined : body);
    };
    if (request.url === '/health/live') {
      send(200, 'application/json', '{"ok":true}');
      return;
    }
    if (request.url?.startsWith('/api/') || request.url === '/api') {
      const proxy = (
        upstream.protocol === 'https:' ? httpsRequest : httpRequest
      )(
        new URL(request.url, upstream),
        {
          method: request.method,
          headers: {
            ...request.headers,
            host: upstream.host,
            'x-forwarded-host': request.headers.host || '',
            'x-forwarded-for':
              process.env.TRUST_PROXY === 'true'
                ? request.headers['x-forwarded-for'] ||
                  request.socket.remoteAddress ||
                  ''
                : request.socket.remoteAddress || '',
          },
        },
        (result) => {
          response.writeHead(result.statusCode || 502, {
            ...result.headers,
            'x-robots-tag': 'noindex, nofollow',
          });
          result.pipe(response);
          result.on('error', () => response.destroy());
        },
      );
      proxy.setTimeout(75000, () => proxy.destroy());
      proxy.on('error', () => {
        if (response.headersSent) {
          response.destroy();
          return;
        }
        send(
          502,
          'application/json',
          JSON.stringify({
            error:
              'Support services are temporarily unavailable. Please retry.',
          }),
          { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' },
        );
      });
      request.on('aborted', () => proxy.destroy());
      response.on('close', () => proxy.destroy());
      request.pipe(proxy);
      return;
    }
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader(
      'Content-Security-Policy',
      contentSecurityPolicy(storageOrigin),
    );
    if (process.env.NODE_ENV === 'production')
      response.setHeader('Strict-Transport-Security', 'max-age=31536000');
    if (!['GET', 'HEAD'].includes(request.method || '')) {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    try {
      const url = new URL(request.url || '/', 'http://localhost');
      let pathname;
      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        send(400, 'text/plain', 'Invalid URL', { 'x-robots-tag': 'noindex' });
        return;
      }
      if (pathname.includes('\0') || pathname.startsWith('/server/')) {
        send(404, 'text/plain', 'Not found', { 'x-robots-tag': 'noindex' });
        return;
      }
      if (pathname === '/robots.txt') {
        send(200, 'text/plain', seo.robotsText(origin, indexing), {
          'cache-control': 'public, max-age=300',
        });
        return;
      }
      if (pathname === '/sitemap.xml') {
        if (!origin || !indexing) {
          send(
            404,
            'text/plain',
            'Sitemap disabled. Configure SITE_URL and enable indexing.',
            { 'x-robots-tag': 'noindex', 'cache-control': 'no-store' },
          );
          return;
        }
        try {
          const articles = await seo.publicApi(
            upstream.origin,
            '/public/sitemap',
          );
          const [blogs, website] = await Promise.all([
            seo.publicApi(upstream.origin, '/public/blog-sitemap'),
            seo.publicApi(upstream.origin, '/public/cms/website'),
          ]);
          send(
            200,
            'application/xml',
            seo.sitemapXml(origin, articles, blogs, website),
            {
              'cache-control': 'public, max-age=60',
            },
          );
        } catch {
          send(503, 'text/plain', 'Sitemap temporarily unavailable', {
            'retry-after': '60',
            'cache-control': 'no-store',
            'x-robots-tag': 'noindex',
          });
        }
        return;
      }
      if (pathname.length > 1 && pathname.endsWith('/')) {
        response
          .writeHead(308, {
            location: `${url.pathname.replace(/\/+$/, '')}${url.search}`,
          })
          .end();
        return;
      }
      if (pathname === '/index.html') {
        response.writeHead(308, { location: `/${url.search}` }).end();
        return;
      }
      const legacy =
        pathname === '/sign-in'
          ? '/internal/sign-in'
          : pathname === '/account'
            ? '/internal/account'
            : pathname === '/agent' || pathname.startsWith('/agent/')
              ? `/internal${pathname.slice('/agent'.length)}`
              : pathname === '/chat' ||
                  pathname === '/tickets' ||
                  (pathname.startsWith('/tickets/') &&
                    pathname !== '/tickets/new')
                ? '/tickets/new'
                : '';
      if (legacy) {
        response
          .writeHead(301, {
            location: `${legacy}${url.search}`,
            'x-robots-tag': 'noindex',
          })
          .end();
        return;
      }
      const filename = path.resolve(directory, `.${pathname}`);
      if (
        filename !== path.resolve(directory) &&
        !filename.startsWith(`${path.resolve(directory)}${path.sep}`)
      ) {
        send(404, 'text/plain', 'Not found', { 'x-robots-tag': 'noindex' });
        return;
      }
      const info = await stat(filename).catch(() => null);
      if (info?.isFile() && pathname !== '/') {
        const extension = path.extname(filename);
        if (!types[extension] || extension === '.html') {
          send(404, 'text/plain', 'Not found', { 'x-robots-tag': 'noindex' });
          return;
        }
        response.writeHead(200, {
          'content-type': `${types[extension]}${['.css', '.js', '.json', '.svg', '.txt'].includes(extension) ? '; charset=utf-8' : ''}`,
          'content-length': info.size,
          'cache-control': pathname.startsWith('/assets/')
            ? 'public,max-age=31536000,immutable'
            : 'public,max-age=3600',
        });
        if (request.method === 'HEAD') {
          response.end();
          return;
        }
        createReadStream(filename)
          .on('error', () => response.destroy())
          .pipe(response);
        return;
      }
      if (path.extname(pathname)) {
        send(404, 'text/plain', 'Not found', { 'x-robots-tag': 'noindex' });
        return;
      }
      const internal =
        pathname === '/internal' || pathname.startsWith('/internal/');
      let status = seo.isPublicPath(pathname) || internal ? 200 : 404;
      let data = [];
      let article;
      let blog;
      if (status === 200 && !internal) {
        try {
          ({ data, article, blog } = await seo.publicPageData(
            url,
            upstream.origin,
          ));
        } catch (error) {
          status = [400, 404].includes(error.status) ? error.status : 503;
        }
      }
      const website = data.find(
        (entry) => entry.key[0] === 'cms' && entry.key[1] === 'website',
      )?.value;
      const metadata = seo.pageMetadata(
        url,
        origin,
        indexing,
        article,
        status,
        website,
        blog,
      );
      const rendered = internal
        ? { html: '', state: undefined }
        : await seo.renderPublicPage(
            `${url.pathname}${url.search}`,
            data,
            status,
          );
      const tagManagerEnabled = status === 200 && seo.isPublicPath(pathname);
      const nonce = tagManagerEnabled ? randomBytes(18).toString('base64') : '';
      response.setHeader(
        'Content-Security-Policy',
        contentSecurityPolicy(storageOrigin, nonce),
      );
      const html = renderTagManager(template, tagManagerEnabled, nonce)
        .replace(
          /<!--seo-head-start-->[\s\S]*?<!--seo-head-end-->/,
          `${seo.metadataHtml(metadata, origin)}<meta name="seo-indexing" content="${Boolean(origin && indexing)}">`,
        )
        .replace('<!--app-html-->', () => rendered.html)
        .replace('<!--app-data-->', () =>
          rendered.state
            ? `<script id="public-page-data" type="application/json">${seo.safeJson(rendered.state)}</script>`
            : '',
        )
        .replace(/<html lang="[^"]*"/, `<html lang="${metadata.language}"`);
      send(status, 'text/html', html, {
        'x-robots-tag': metadata.robots,
        'cache-control': 'no-store',
        ...(status === 503 ? { 'retry-after': '60' } : {}),
      });
    } catch (error) {
      console.error(
        JSON.stringify({
          event: 'frontend_render_error',
          message:
            error instanceof Error
              ? error.message
              : 'Unexpected rendering failure',
          ...(error instanceof Error ? { stack: error.stack } : {}),
        }),
      );
      if (response.headersSent) {
        response.destroy();
        return;
      }
      send(
        500,
        'text/plain',
        'The website is temporarily unavailable. Please retry.',
        { 'x-robots-tag': 'noindex', 'cache-control': 'no-store' },
      );
    }
  });
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const server = await createFrontendServer();
  server.listen(
    Number(process.env.PORT || 4175),
    process.env.HOST || '0.0.0.0',
    () =>
      console.log(
        `Addissystems frontend listening on ${process.env.PORT || 4175}`,
      ),
  );
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, () => {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(1), 10000).unref();
    });
  }
}
