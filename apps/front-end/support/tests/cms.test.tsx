import assert from 'node:assert/strict';
import test from 'node:test';
import {
  blogContentSchema,
  websiteContentSchema,
} from '@hex-support/contracts';
import { QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { ContentBlocks } from '../src/features/cms/blocks';
import {
  CmsHeading,
  useCms,
  WebsitePreview,
} from '../src/features/cms/website-content';
import { createQueryClient } from '../src/lib/api-client';
import { metadataHtml, pageMetadata, sitemapXml } from '../src/lib/seo';

test('CMS content and heading overrides render on the server and escape text', () => {
  const content = websiteContentSchema.parse({
    values: { hero: '<script>bad()</script>' },
    headings: { hero: 'h2' },
  });
  function Hero() {
    const cms = useCms();
    return (
      <CmsHeading cmsKey="hero" as="h1">
        {cms('hero', 'Default')}
      </CmsHeading>
    );
  }
  const html = renderToStaticMarkup(
    <QueryClientProvider client={createQueryClient()}>
      <WebsitePreview.Provider value={content}>
        <Hero />
      </WebsitePreview.Provider>
    </QueryClientProvider>,
  );
  assert.equal(html, '<h2>&lt;script&gt;bad()&lt;/script&gt;</h2>');
});
test('Blog blocks preserve safe structure without executing pasted markup or invalid preview links', () => {
  const content = blogContentSchema.parse({
    slug: 'hello',
    title: 'Hello business',
    blocks: [
      { id: 'a', type: 'heading', text: 'Getting started', level: 'h3' },
      { id: 'b', type: 'paragraph', text: '<img src=x onerror=alert(1)>' },
      { id: 'c', type: 'image', url: '/photo.jpg', alt: 'Our team' },
    ],
    seo: {},
  });
  const html = renderToStaticMarkup(
    <ContentBlocks
      blocks={[
        ...content.blocks,
        {
          id: 'bad',
          type: 'button',
          text: 'Unsafe',
          url: 'javascript:alert(1)',
          alt: '',
          level: 'h2',
        },
      ]}
    />,
  );
  assert.match(html, /<h3>Getting started<\/h3>/);
  assert.match(html, /&lt;img/);
  assert.doesNotMatch(html, /href="javascript:/);
  assert.match(html, /alt="Our team"/);
});
test('CMS metadata appears in initial HTML; noindex and blog sitemap entries respect publishing settings', () => {
  const website = websiteContentSchema.parse({
    seo: {
      '/': {
        title: 'CMS title',
        description: 'Description from CMS',
        keywords: 'invoices, Ethiopia',
        image: '/hero.jpg',
        tags: [{ name: 'google-site-verification', content: 'token"<&' }],
      },
      '/contact': { noindex: true },
    },
  });
  const origin = 'https://example.test';
  const meta = pageMetadata(
    new URL(origin),
    origin,
    true,
    undefined,
    200,
    website,
  );
  const html = metadataHtml(meta, origin);
  assert.match(html, /<title>CMS title<\/title>/);
  assert.match(
    html,
    /name="google-site-verification" content="token&quot;&lt;&amp;"/,
  );
  assert.match(html, /name="keywords" content="invoices, Ethiopia"/);
  assert.match(html, /https:\/\/example.test\/hero.jpg/);
  assert.match(
    pageMetadata(
      new URL('/contact', origin),
      origin,
      true,
      undefined,
      200,
      website,
    ).robots,
    /^noindex/,
  );
  const blog = {
    id: 'post',
    content: blogContentSchema.parse({
      slug: 'hello',
      title: 'A blog title',
      summary: 'Blog summary',
      blocks: [{ id: 'p', type: 'paragraph', text: 'Body' }],
      seo: { title: 'Blog SEO title' },
    }),
    published_at: '2026-12-05T10:00:00Z',
  };
  const blogMeta = pageMetadata(
    new URL('/blog/hello', origin),
    origin,
    true,
    undefined,
    200,
    website,
    blog,
  );
  assert.equal(blogMeta.title, 'Blog SEO title');
  assert.equal(blogMeta.type, 'article');
  assert.match(blogMeta.robots, /^index/);
  assert.match(JSON.stringify(blogMeta.structuredData), /BlogPosting/);
  const xml = sitemapXml(
    origin,
    [],
    [{ slug: 'hello', locale: 'en', published_at: blog.published_at }],
    website,
  );
  assert.match(xml, /\/blog\/hello/);
  assert.doesNotMatch(xml, /<loc>https:\/\/example.test\/contact<\/loc>/);
});
