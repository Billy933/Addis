import { dehydrate, type QueryKey } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { renderToString } from 'react-dom/server';
import { createQueryClient } from './lib/api-client';
import { AppProviders } from './providers/app-providers';
import { routeTree } from './routeTree.gen';

export { publicApi, publicPageData } from './lib/public-page-data';
export {
  isPublicPath,
  metadataHtml,
  pageMetadata,
  robotsText,
  safeJson,
  sitemapXml,
  siteOrigin,
} from './lib/seo';

export function renderPublicPage(
  url: string,
  data: { key: QueryKey; value: unknown }[],
  status = 200,
) {
  return renderPage(url, data, status);
}

async function renderPage(
  url: string,
  data: { key: QueryKey; value: unknown }[],
  status: number,
) {
  const client = createQueryClient();
  for (const entry of data) client.setQueryData(entry.key, entry.value);
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [url] }),
    isServer: true,
  });
  await router.load();
  const html = renderToString(
    <AppProviders client={client}>
      {status >= 400 ? (
        <main className="content">
          <h1>
            {status === 404 ? 'Page not found.' : 'Please try again shortly.'}
          </h1>
          <p>
            {status === 404
              ? 'This page is unavailable or has been removed.'
              : 'We could not load this content. You can still contact our team.'}
          </p>
          <a href="/">Return home</a>
          {' · '}
          <a href="/contact">Contact our team</a>
        </main>
      ) : (
        <RouterProvider router={router} />
      )}
    </AppProviders>,
  );
  const state = dehydrate(client);
  client.clear();
  return { html, state };
}
