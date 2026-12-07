import type { QueryKey } from '@tanstack/react-query';
import { isArticlePath, type PublicArticle } from './seo';
import type { PublicPost } from '../features/cms/blog';

export class PublicPageError extends Error {
  constructor(public status: number) {
    super(
      status === 404
        ? 'Page not found'
        : 'Public content is temporarily unavailable',
    );
  }
}

export async function publicApi<T>(upstream: string, path: string): Promise<T> {
  // Only public, same-backend reads. Never forward a visitor's cookies or staff headers.
  if (!path.startsWith('/public/'))
    throw new Error('Only public content may be rendered');
  const response = await fetch(new URL(`/api${path}`, upstream), {
    signal: AbortSignal.timeout(3000),
    redirect: 'error',
    headers: { accept: 'application/json' },
  });
  if (!response.ok)
    throw new PublicPageError(
      response.status === 404 ? 404 : response.status === 400 ? 400 : 503,
    );
  const payload = await response.json();
  return payload.data as T;
}

export async function publicPageData(url: URL, upstream: string) {
  const data: { key: QueryKey; value: unknown }[] = [];
  let article: PublicArticle | undefined;
  let blog: PublicPost | undefined;
  const add = async (key: QueryKey, path: string) => {
    const value = await publicApi(upstream, path);
    data.push({ key, value });
    return value;
  };
  const path = url.pathname;
  const locale = url.searchParams.get('locale') === 'am' ? 'am' : 'en';
  const websiteRequest = add(['cms', 'website'], '/public/cms/website').catch(
    () => undefined,
  );
  if (path === '/' || path === '/help') {
    const requests = [add(['faqs', 'home'], '/public/faqs?limit=5')];
    if (path === '/help')
      requests.push(
        add(['categories'], '/public/categories'),
        add(['popular-articles'], '/public/articles'),
      );
    // The product page stays available during a support API outage.
    const results = await Promise.allSettled(requests);
    if (
      path === '/help' &&
      results.some((result) => result.status === 'rejected')
    )
      throw new PublicPageError(503);
  } else if (path === '/knowledge') {
    const q = url.searchParams.get('q') || '';
    const category = url.searchParams.get('category') || '';
    const page = Math.max(1, Number(url.searchParams.get('page') || 1));
    const faq = url.searchParams.get('view') === 'faq';
    const query = new URLSearchParams({
      q,
      category,
      locale,
      page: String(page),
    });
    await Promise.all([
      add(['categories'], '/public/categories'),
      add(
        faq
          ? ['faqs', 'knowledge', q, category, locale, page]
          : ['articles', q, category, locale, page],
        `/public/${faq ? 'faqs' : 'articles'}?${query}`,
      ),
    ]);
  } else if (path === '/blog') {
    await add(['blog', locale, 1], `/public/blog?locale=${locale}&page=1`);
  } else if (/^\/blog\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path)) {
    const slug = path.slice('/blog/'.length);
    blog = (await add(
      ['blog-post', slug, locale],
      `/public/blog/${slug}?locale=${locale}`,
    )) as PublicPost;
  } else if (isArticlePath(path)) {
    const slug = path.slice('/articles/'.length);
    article = (await add(
      ['article', slug, locale],
      `/public/articles/${slug}?locale=${locale}`,
    )) as PublicArticle;
  } else if (path === '/tickets/new') {
    await add(['categories'], '/public/categories').catch(() => undefined);
  } else if (path === '/status') {
    await Promise.all([
      add(['status'], '/public/status'),
      add(['incidents'], '/public/incidents'),
    ]);
  }
  await websiteRequest;
  return { data, article, blog };
}
