import assert from 'node:assert/strict';
import { once } from 'node:events';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { build } from 'vite';
import { renderTagManager } from '../scripts/tag-manager.mjs';
import { createFrontendServer } from '../server.mjs';
import {
  metadataHtml,
  pageMetadata,
  safeJson,
  siteOrigin,
} from '../src/lib/seo';

test('Tag Manager initializes the supplied container once and propagates the CSP nonce', async () => {
  const template = await readFile(
    new URL('../index.html', import.meta.url),
    'utf8',
  );
  const html = renderTagManager(template, true, 'test-nonce');
  const script = html.match(/<script nonce="test-nonce">([\s\S]*?)<\/script>/);
  assert.ok(script);
  const inserted: { async?: boolean; src?: string; nonce?: string }[] = [];
  const existingEvent = { event: 'existing-event' };
  const window = { dataLayer: [existingEvent] };
  const document = {
    getElementsByTagName: () => [
      {
        parentNode: {
          insertBefore: (element: {
            async?: boolean;
            src?: string;
            nonce?: string;
          }) => inserted.push(element),
        },
      },
    ],
    createElement: () => ({
      setAttribute(name: string, value: string) {
        Object.assign(this, { [name]: value });
      },
    }),
    querySelector: () => ({ nonce: 'test-nonce' }),
  };
  runInNewContext(script[1], { window, document });
  assert.equal(inserted.length, 1);
  assert.equal(inserted[0].async, true);
  assert.equal(
    inserted[0].src,
    'https://www.googletagmanager.com/gtm.js?id=GTM-KBHJ5DL6',
  );
  assert.equal(inserted[0].nonce, 'test-nonce');
  assert.equal(window.dataLayer[0], existingEvent);
  assert.equal(window.dataLayer[1].event, 'gtm.js');
  assert.doesNotMatch(html, /__GTM_NONCE__/);
  assert.doesNotMatch(
    renderTagManager(template, false),
    /googletagmanager|GTM-KBHJ5DL6|__GTM_NONCE__/,
  );
});

test('Canonical metadata uses the configured origin, escapes content and excludes private/search pages', () => {
  const origin = siteOrigin('https://invoice.example.test/');
  assert.equal(origin, 'https://invoice.example.test');
  for (const value of [
    'javascript:alert(1)',
    'https://user:password@example.test',
    'https://example.test/path',
    'https://example.test/?q=1',
  ])
    assert.throws(() => siteOrigin(value));
  const page = pageMetadata(
    new URL('https://poisoned.test/contact?intent=demo&utm_source=test'),
    origin,
  );
  assert.equal(page.canonical, `${origin}/contact`);
  assert.match(page.robots, /^index,/);
  for (const pathname of [
    '/internal',
    '/internal/sign-in',
    '/internal/tickets',
    '/tickets/new',
    '/status',
    '/knowledge?q=invoice',
  ])
    assert.match(
      pageMetadata(new URL(pathname, origin), origin).robots,
      /^noindex,/,
    );
  assert.match(pageMetadata(new URL(origin), '').robots, /^noindex,/);
  assert.equal(
    pageMetadata(new URL('/knowledge?locale=am&view=faq', origin), origin)
      .canonical,
    `${origin}/knowledge?locale=am&view=faq`,
  );
  const hostile = '</script><script>alert("x")</script>';
  assert.doesNotMatch(safeJson({ answer: hostile }), /</);
  assert.equal(JSON.parse(safeJson({ answer: hostile })).answer, hostile);
  assert.doesNotMatch(
    metadataHtml({ ...page, title: hostile }, origin),
    /<script>alert/,
  );
});

test('Production HTTP serves crawlable public HTML, fresh published answers, safe metadata and correct indexing/status responses', async (t) => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const directory = await mkdtemp(path.join(tmpdir(), 'hex-seo-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await writeFile(
    path.join(directory, 'index.html'),
    await readFile(path.join(root, 'index.html')),
  );
  await mkdir(path.join(directory, 'brand'));
  await copyFile(
    path.join(root, 'public/brand/social-preview.jpg'),
    path.join(directory, 'brand/social-preview.jpg'),
  );
  await copyFile(
    path.join(root, 'public/llms.txt'),
    path.join(directory, 'llms.txt'),
  );
  await build({
    root,
    configFile: path.join(root, 'vite.config.ts'),
    logLevel: 'silent',
    build: {
      ssr: path.join(root, 'src/entry-server.tsx'),
      outDir: path.join(directory, 'server'),
      emptyOutDir: false,
      copyPublicDir: false,
    },
  });
  const renderer = await import(
    pathToFileURL(path.join(directory, 'server/entry-server.js')).href
  );
  const requests: { path: string; cookie?: string; staff?: string }[] = [];
  let outage = false;
  let answer = 'A published FAQ answer for Ethiopian business invoicing.';
  const backend = createServer((request, response) => {
    const url = new URL(request.url || '/', 'http://localhost');
    requests.push({
      path: url.pathname,
      cookie: request.headers.cookie,
      staff: String(request.headers['x-support-tenant'] || ''),
    });
    response.setHeader('content-type', 'application/json');
    if (outage) {
      response.writeHead(503).end(JSON.stringify({ error: 'Unavailable' }));
      return;
    }
    if (url.pathname === '/api/public/articles/missing') {
      response.writeHead(404).end(JSON.stringify({ error: 'Not found' }));
      return;
    }
    let data: unknown;
    if (url.pathname === '/api/public/cms/website')
      data = { values: {}, headings: {}, seo: {} };
    else if (url.pathname === '/api/public/blog-sitemap') data = [];
    else if (url.pathname === '/api/public/sitemap')
      data = [
        {
          slug: 'invoice-help',
          locale: 'en',
          published_at: '2026-11-19T08:00:00Z',
        },
        {
          slug: 'invoice-help',
          locale: 'am',
          published_at: '2026-11-19T08:00:00Z',
        },
      ];
    else if (url.pathname === '/api/public/categories')
      data = [
        {
          slug: 'invoices',
          name: 'Invoices',
          description: 'Invoice help',
          icon: 'invoice',
          articles: 1,
        },
      ];
    else if (url.pathname === '/api/public/faqs')
      data = {
        items: [
          {
            slug: 'invoice-help',
            locale: 'en',
            question: 'How can I get invoice help?',
            answer,
            category: 'invoices',
            videoUrl: '',
          },
        ],
        total: 1,
      };
    else if (url.pathname.startsWith('/api/public/articles/'))
      data = {
        id: 'published-article',
        published_at: '2026-11-19T08:00:00Z',
        content: {
          title: 'How to create an invoice',
          summary: 'Reviewed invoice guidance.',
          category: 'invoices',
          body: answer,
        },
      };
    else data = { items: [], total: 0 };
    response.end(JSON.stringify({ data }));
  });
  const listen = async (server: Server) => {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    return `http://127.0.0.1:${address.port}`;
  };
  const stop = async (server: Server) => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };
  const upstreamUrl = await listen(backend);
  t.after(() => stop(backend));
  const origin = 'https://invoice.example.test';
  const frontend = await createFrontendServer({
    directory,
    upstreamUrl,
    siteUrl: origin,
    renderer,
  });
  const base = await listen(frontend);
  t.after(() => stop(frontend));
  const request = (url: string, init?: RequestInit) =>
    fetch(`${base}${url}`, init);

  const homepage = await request('/', {
    headers: {
      host: 'poisoned.example.test',
      cookie: 'private-session=secret',
      'x-support-tenant': 'private-staff',
    },
  });
  assert.equal(homepage.status, 200);
  const html = await homepage.text();
  const nonce = html.match(/<script nonce="([^"]+)">/)?.[1];
  assert.ok(nonce && nonce !== '__GTM_NONCE__');
  const csp = homepage.headers.get('content-security-policy') || '';
  assert.ok(csp.includes(`'nonce-${nonce}'`));
  assert.match(csp, /https:\/\/www\.googletagmanager\.com/);
  assert.match(csp, /https:\/\/\*\.google-analytics\.com/);
  assert.doesNotMatch(
    csp.match(/script-src [^;]+/)?.[0] || '',
    /unsafe-inline|unsafe-eval/,
  );
  assert.match(html, /'GTM-KBHJ5DL6'/);
  assert.match(html, /<noscript>[\s\S]*ns\.html\?id=GTM-KBHJ5DL6/);
  const anotherPage = await request('/contact');
  const anotherHtml = await anotherPage.text();
  const anotherNonce = anotherHtml.match(/<script nonce="([^"]+)">/)?.[1];
  assert.ok(anotherNonce && anotherNonce !== nonce);
  assert.ok(
    anotherPage.headers
      .get('content-security-policy')
      ?.includes(`'nonce-${anotherNonce}'`),
  );
  assert.match(html, /<h1[^>]*>Your business\./);
  assert.match(html, /Your invoices\./);
  assert.match(html, /Our partners/);
  assert.match(html, /class="unified-footer-grid"/);
  assert.match(html, new RegExp(answer));
  assert.match(
    html,
    /<link rel="canonical" href="https:\/\/invoice.example.test\/"/,
  );
  assert.match(html, /"@type":"Organization"/);
  assert.doesNotMatch(
    html,
    /poisoned\.example|private-session|private-staff|<!--app-html-->/,
  );
  assert.ok(
    requests.every(
      (entry) =>
        entry.path.startsWith('/api/public/') && !entry.cookie && !entry.staff,
    ),
  );
  assert.match(html, /<script id="public-page-data" type="application\/json">/);

  const faq = await request('/knowledge?view=faq');
  const faqHtml = await faq.text();
  assert.match(faqHtml, /How can I get invoice help/);
  assert.match(faqHtml, new RegExp(answer));
  assert.match(faqHtml, /href="\/articles\/invoice-help\?locale=en"/);

  const article = await request('/articles/invoice-help?utm_source=mail');
  const articleHtml = await article.text();
  assert.match(
    articleHtml,
    /<title>How to create an invoice \| Addissystems Help<\/title>/,
  );
  assert.match(articleHtml, /"@type":"Article"/);
  assert.doesNotMatch(articleHtml, /rel="canonical"[^>]+utm_source/);
  answer = 'The published answer has changed.';
  assert.match(
    await (await request('/articles/invoice-help')).text(),
    /The published answer has changed/,
  );
  assert.equal(article.headers.get('cache-control'), 'no-store');
  assert.equal((await request('/articles/invoice-help?locale=am')).status, 200);

  requests.length = 0;
  const internal = await request('/internal/tickets');
  assert.match(internal.headers.get('x-robots-tag') || '', /noindex/);
  const internalHtml = await internal.text();
  assert.match(internalHtml, /name="robots" content="noindex/);
  assert.doesNotMatch(
    internalHtml,
    /googletagmanager|GTM-KBHJ5DL6|__GTM_NONCE__/,
  );
  assert.doesNotMatch(
    internal.headers.get('content-security-policy') || '',
    /googletagmanager|nonce-/,
  );
  assert.equal(
    requests.length,
    0,
    'Staff content must never be rendered or fetched by SEO',
  );
  for (const url of [
    '/not-a-page',
    '/articles/missing',
    '/assets/missing.js',
    '/server/entry-server.js',
  ]) {
    const result = await request(url);
    assert.equal(result.status, 404, url);
    assert.match(result.headers.get('x-robots-tag') || '', /noindex/);
  }
  const legacy = await request('/agent/tickets?state=open', {
    redirect: 'manual',
  });
  assert.equal(legacy.status, 301);
  assert.equal(legacy.headers.get('location'), '/internal/tickets?state=open');
  assert.equal((await request('/help/', { redirect: 'manual' })).status, 308);
  assert.match(
    await (await request('/robots.txt')).text(),
    /Sitemap: https:\/\/invoice.example.test\/sitemap.xml/,
  );
  const sitemap = await request('/sitemap.xml');
  assert.equal(sitemap.status, 200);
  const xml = await sitemap.text();
  assert.match(
    xml,
    /<loc>https:\/\/invoice.example.test\/articles\/invoice-help\?locale=am<\/loc>/,
  );
  assert.doesNotMatch(xml, /internal|agent|tickets|status|missing/);
  assert.equal((await request('/brand/social-preview.jpg')).status, 200);
  const llmsContent = await readFile(
    path.join(root, 'public/llms.txt'),
    'utf8',
  );
  const llms = await request('/llms.txt');
  assert.equal(llms.status, 200);
  assert.equal(llms.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(await llms.text(), llmsContent);
  const llmsHead = await request('/llms.txt', { method: 'HEAD' });
  assert.equal(llmsHead.status, 200);
  assert.equal(
    llmsHead.headers.get('content-type'),
    'text/plain; charset=utf-8',
  );
  assert.equal(
    Number(llmsHead.headers.get('content-length')),
    Buffer.byteLength(llmsContent),
  );
  assert.equal(await llmsHead.text(), '');
  assert.equal((await request('/help', { method: 'HEAD' })).status, 200);
  assert.match(
    (await request('/api/config')).headers.get('x-robots-tag') || '',
    /noindex/,
  );

  outage = true;
  assert.equal((await request('/sitemap.xml')).status, 503);
  assert.equal((await request('/articles/invoice-help')).status, 503);
  assert.equal((await request('/help')).status, 503);
  assert.equal(
    (await request('/')).status,
    200,
    'Product content stays available without the support API',
  );
  outage = false;
  const preview = await createFrontendServer({
    directory,
    upstreamUrl,
    siteUrl: '',
    renderer,
  });
  t.after(() => stop(preview));
  const previewBase = await listen(preview);
  assert.match(
    (await fetch(`${previewBase}/`)).headers.get('x-robots-tag') || '',
    /noindex/,
  );
  assert.match(
    await (await fetch(`${previewBase}/robots.txt`)).text(),
    /Disallow: \//,
  );
  assert.equal((await fetch(`${previewBase}/sitemap.xml`)).status, 404);
});
