import { useQueryClient } from '@tanstack/react-query';
import { useRouterState } from '@tanstack/react-router';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { ApiError } from '../lib/api-client';
import { useWebsite } from '../features/cms/website-content';
import type { PublicPost } from '../features/cms/blog';
import {
  isArticlePath,
  isPublicPath,
  metadataHtml,
  type PublicArticle,
  pageMetadata,
  siteOrigin,
} from '../lib/seo';

export function PageSeo() {
  const website = useWebsite();
  const location = useRouterState({ select: (state) => state.location });
  const locale =
    new URLSearchParams(location.searchStr).get('locale') === 'am'
      ? 'am'
      : 'en';
  const cache = useQueryClient();
  const store = useMemo(() => {
    const key = isArticlePath(location.pathname)
      ? ['article', location.pathname.slice('/articles/'.length), locale]
      : location.pathname.startsWith('/blog/')
        ? ['blog-post', location.pathname.slice('/blog/'.length), locale]
        : null;
    return {
      subscribe: (callback: () => void) =>
        cache.getQueryCache().subscribe(callback),
      snapshot: () =>
        key ? cache.getQueryState<PublicArticle | PublicPost>(key) : undefined,
    };
  }, [cache, location.pathname, locale]);
  // Observe the page's existing query without changing its fetch options.
  const article = useSyncExternalStore(
    store.subscribe,
    store.snapshot,
    store.snapshot,
  );
  useEffect(() => {
    const origin = siteOrigin(
      document.querySelector<HTMLMetaElement>('meta[name="site-url"]')
        ?.content ||
        import.meta.env.VITE_SITE_URL ||
        '',
    );
    const indexing =
      document.querySelector<HTMLMetaElement>('meta[name="seo-indexing"]')
        ?.content !== 'false';
    const status =
      article?.error instanceof ApiError
        ? article.error.status
        : !isPublicPath(location.pathname) &&
            !location.pathname.startsWith('/internal')
          ? 404
          : 200;
    const metadata = pageMetadata(
      new URL(
        `${location.pathname}${location.searchStr}`,
        window.location.origin,
      ),
      origin,
      indexing,
      isArticlePath(location.pathname)
        ? (article?.data as PublicArticle)
        : undefined,
      status,
      website,
      location.pathname.startsWith('/blog/')
        ? (article?.data as PublicPost)
        : undefined,
    );
    document.head.querySelectorAll('[data-seo],title').forEach((element) => {
      element.remove();
    });
    document.head.insertAdjacentHTML(
      'beforeend',
      metadataHtml(metadata, origin),
    );
    document.documentElement.lang = metadata.language;
  }, [
    location.pathname,
    location.searchStr,
    article?.data,
    article?.error,
    website,
  ]);
  return null;
}
