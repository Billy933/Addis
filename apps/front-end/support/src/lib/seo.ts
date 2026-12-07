import type { WebsiteContent } from '@hex-support/contracts';
import type { PublicPost } from '../features/cms/blog';
import type { ArticleContent } from '../features/knowledge/types';

export const publicPaths = [
  '/',
  '/contact',
  '/help',
  '/knowledge',
  '/knowledge?view=faq',
  '/blog',
] as const;
export type PublicArticle = {
  id: string;
  content: ArticleContent;
  published_at: string;
};
export type SitemapArticle = {
  slug: string;
  locale: string;
  published_at: string;
};
export type PageMetadata = {
  title: string;
  description: string;
  canonical: string;
  language: string;
  robots: string;
  image: string;
  type: 'website' | 'article';
  structuredData: Record<string, unknown>[];
  keywords?: string;
  tags?: { name: string; content: string }[];
};

export function siteOrigin(value = '') {
  if (!value) return '';
  const url = new URL(value);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'SITE_URL must be an HTTP(S) origin without credentials, a path, query or fragment',
    );
  }
  return url.origin;
}

export function isArticlePath(path: string) {
  return (
    /^\/articles\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path) && path.length <= 170
  );
}

export function isPublicPath(path: string) {
  return (
    [
      '/',
      '/contact',
      '/help',
      '/knowledge',
      '/tickets/new',
      '/status',
      '/blog',
    ].includes(path) ||
    isArticlePath(path) ||
    (/^\/blog\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path) && path.length <= 166)
  );
}

export function escapeHtml(value: unknown) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        character
      ] || character,
  );
}

export function safeJson(value: unknown) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function pageMetadata(
  url: URL,
  origin: string,
  indexing = true,
  article?: PublicArticle,
  status = 200,
  website?: WebsiteContent,
  blog?: PublicPost,
): PageMetadata {
  const path = url.pathname;
  const amharic = url.searchParams.get('locale') === 'am';
  const faq = path === '/knowledge' && url.searchParams.get('view') === 'faq';
  const descriptions: Record<string, [string, string]> = {
    '/blog': [
      'Blog | Addissystems',
      'News, ideas and practical guidance for Ethiopian businesses from Addissystems.',
    ],
    '/': [
      'E-invoicing Software in Ethiopia',
      'Create invoices, manage transactions and connect your ERP or POS with Addissystems. Explore our e-invoicing platform and local support in Addis Ababa.',
    ],
    '/contact': [
      'Contact Addissystems | Demos & Sales',
      'Contact our Addis Ababa team for an e-invoicing demo, a tailored business quote or ERP and POS integration support.',
    ],
    '/help': [
      'Help Center | Addissystems',
      'Get help with Hex and Addissystems. Find published guides and FAQ answers, or submit a support request with your company details.',
    ],
    '/knowledge': [
      faq
        ? 'Frequently Asked Questions | Addissystems'
        : 'Guides & FAQ | Addissystems',
      'Find practical answers about invoices, payments, account access and integrations in our published guides and frequently asked questions.',
    ],
    '/tickets/new': [
      'Submit a Support Request | Addissystems',
      'Send your company and contact details to our support team. Get a ticket reference without creating an account.',
    ],
    '/status': [
      'Service Updates | Addissystems',
      'Current service observations, published incidents and scheduled maintenance updates.',
    ],
  };
  let [title, description] =
    descriptions[path] ||
    (isArticlePath(path)
      ? [
          'Help Article | Addissystems',
          'Published guidance from the Addissystems help center.',
        ]
      : [
          path === '/internal/sign-in'
            ? 'Staff Sign In | Addissystems'
            : 'Internal Workspace | Addissystems',
          'Staff workspace for managing support requests and published help content.',
        ]);
  if (article) {
    title = `${article.content.title} | Addissystems Help`;
    description = (article.content.summary || article.content.body)
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);
  }
  if (blog) {
    title = blog.content.title;
    description = blog.content.summary;
  }
  if (path === '/') title += ' | Addissystems';
  if (status >= 400) {
    title =
      status === 404
        ? 'Page Not Found | Addissystems'
        : 'Temporarily Unavailable | Addissystems';
    description =
      status === 404
        ? 'This page could not be found. Visit the Addissystems website or help center.'
        : 'Please try again shortly or contact the Addissystems team directly.';
  }
  const canonicalPath = new URL(path, 'https://placeholder.invalid');
  if (
    (path === '/knowledge' ||
      isArticlePath(path) ||
      path.startsWith('/blog')) &&
    amharic
  )
    canonicalPath.searchParams.set('locale', 'am');
  if (faq) canonicalPath.searchParams.set('view', 'faq');
  const filtered =
    path === '/knowledge' &&
    ['q', 'category', 'page'].some((key) => Boolean(url.searchParams.get(key)));
  const seoKey = `${path}${faq ? '?view=faq' : amharic ? '?locale=am' : ''}`;
  const override =
    blog?.content.seo || website?.seo?.[seoKey] || website?.seo?.[path];
  if (status === 200 && isPublicPath(path)) {
    title = override?.title || title;
    description = override?.description || description;
  }
  const indexable = Boolean(
    origin &&
      indexing &&
      status === 200 &&
      isPublicPath(path) &&
      !['/tickets/new', '/status'].includes(path) &&
      !filtered &&
      !override?.noindex &&
      (!path.startsWith('/blog/') || blog) &&
      (!isArticlePath(path) || article),
  );
  let canonical =
    origin && isPublicPath(path) && !filtered && status === 200
      ? `${origin}${canonicalPath.pathname}${canonicalPath.search}`
      : '';
  const structuredData: Record<string, unknown>[] = [];
  if (canonical && override?.canonical) canonical = override.canonical;
  if (indexable) {
    if (path === '/') {
      structuredData.push({
        '@context': 'https://schema.org',
        '@type': 'Organization',
        '@id': `${origin}/#organization`,
        name: 'Addissystems',
        url: origin,
        logo: `${origin}/brand/addissystems.png`,
        email: 'sales@addissystems.et',
        telephone: '+251970555354',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Siti Mall, 5th Floor, Megenagna',
          addressLocality: 'Addis Ababa',
          addressCountry: 'ET',
        },
      });
      structuredData.push({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        name: 'Addissystems',
        url: origin,
        publisher: { '@id': `${origin}/#organization` },
        inLanguage: ['en', 'am'],
      });
    }
    structuredData.push({
      '@context': 'https://schema.org',
      '@type': blog
        ? 'BlogPosting'
        : article
          ? 'Article'
          : path === '/contact'
            ? 'ContactPage'
            : path === '/knowledge'
              ? 'CollectionPage'
              : 'WebPage',
      name: blog?.content.title || article?.content.title || title,
      headline: blog?.content.title || article?.content.title || title,
      description,
      url: canonical,
      inLanguage: amharic ? 'am' : 'en-ET',
      ...(blog
        ? {
            datePublished: blog.published_at,
            dateModified: blog.published_at,
            author: { '@type': 'Person', name: blog.content.author },
            ...(blog.content.cover
              ? { image: new URL(blog.content.cover, origin).href }
              : {}),
          }
        : {}),
      ...(article
        ? {
            datePublished: article.published_at,
            dateModified: article.published_at,
            publisher: {
              '@type': 'Organization',
              name: 'Addissystems',
              url: origin,
            },
          }
        : {}),
    });
    if (path !== '/') {
      const crumbs = [{ name: 'Home', item: `${origin}/` }];
      if (isArticlePath(path))
        crumbs.push({ name: 'Help center', item: `${origin}/help` });
      crumbs.push({
        name: article?.content.title || title.split(' | ')[0],
        item: canonical,
      });
      structuredData.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map((crumb, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          ...crumb,
        })),
      });
    }
  }
  return {
    title,
    description,
    canonical,
    language: amharic ? 'am' : 'en-ET',
    robots: indexable
      ? 'index, follow, max-image-preview:large'
      : 'noindex, follow',
    image: origin
      ? new URL(
          override?.image || blog?.content.cover || '/brand/social-preview.jpg',
          origin,
        ).href
      : '',
    type: article || blog ? 'article' : 'website',
    keywords: override?.keywords || '',
    tags: override?.tags,
    structuredData,
  };
}

export function metadataHtml(metadata: PageMetadata, origin: string) {
  const customTags = (metadata.tags || [])
    .map(
      (tag) =>
        `<meta ${tag.name.startsWith('og:') ? 'property' : 'name'}="${escapeHtml(tag.name)}" content="${escapeHtml(tag.content)}" data-seo="true">`,
    )
    .join('\n');
  const meta = (key: string, content: string, property = false) =>
    `<meta ${property ? 'property' : 'name'}="${key}" content="${escapeHtml(content)}" data-seo="true">${key === 'description' && metadata.keywords ? `<meta name="keywords" content="${escapeHtml(metadata.keywords)}" data-seo="true">` : ''}${key === 'description' ? customTags : ''}`;
  return `<title>${escapeHtml(metadata.title)}</title>\n${meta('description', metadata.description)}\n${meta('robots', metadata.robots)}\n${meta('site-url', origin)}\n${meta('og:title', metadata.title, true)}\n${meta('og:description', metadata.description, true)}\n${meta('og:type', metadata.type, true)}\n${meta('og:site_name', 'Addissystems', true)}\n${meta('og:locale', metadata.language === 'am' ? 'am_ET' : 'en_ET', true)}\n${meta('twitter:card', 'summary_large_image')}\n${meta('twitter:title', metadata.title)}\n${meta('twitter:description', metadata.description)}\n${metadata.canonical ? `<link rel="canonical" href="${escapeHtml(metadata.canonical)}" data-seo="true">\n${meta('og:url', metadata.canonical, true)}` : ''}\n${metadata.image ? `${meta('og:image', metadata.image, true)}\n${meta('og:image:alt', 'Addissystems e-invoicing for Ethiopian businesses', true)}\n${meta('twitter:image', metadata.image)}` : ''}\n${metadata.structuredData.map((data) => `<script type="application/ld+json" data-seo="true">${safeJson(data)}</script>`).join('\n')}`;
}

export function robotsText(origin: string, indexing: boolean) {
  // Let crawlers fetch HTML so they can read noindex. Authentication protects staff data.
  return `User-agent: *\n${origin && indexing ? 'Allow: /\nDisallow: /api/\n' : 'Disallow: /\n'}${origin && indexing ? `Sitemap: ${origin}/sitemap.xml\n` : ''}`;
}

export function sitemapXml(
  origin: string,
  articles: SitemapArticle[],
  blogs: SitemapArticle[] = [],
  website?: WebsiteContent,
) {
  if (!origin) throw new Error('Configure SITE_URL before serving the sitemap');
  if (articles.length > 49990) throw new Error('Sitemap requires pagination');
  const locations = publicPaths.map((path) =>
    website?.seo?.[path]?.noindex
      ? ''
      : `<url><loc>${escapeHtml(`${origin}${path}`)}</loc></url>`,
  );
  if (articles.length + blogs.length > 49990)
    throw new Error('Sitemap requires pagination');
  for (const article of [
    ...articles.map((a) => ({ ...a, kind: 'articles' })),
    ...blogs.map((a) => ({ ...a, kind: 'blog' })),
  ]) {
    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug) ||
      article.slug.length > 160 ||
      !['en', 'am'].includes(article.locale)
    )
      continue;
    const path = `/${article.kind}/${article.slug}${article.locale === 'am' ? '?locale=am' : ''}`;
    if ((website?.seo?.[path] || website?.seo?.[path.split('?')[0]])?.noindex)
      continue;
    const url = `${origin}${path}`;
    const date = new Date(article.published_at);
    locations.push(
      `<url><loc>${escapeHtml(url)}</loc>${Number.isNaN(date.getTime()) ? '' : `<lastmod>${date.toISOString()}</lastmod>`}</url>`,
    );
  }
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${locations.join('')}</urlset>`;
}
