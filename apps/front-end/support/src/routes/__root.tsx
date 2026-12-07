import {
  createRootRoute,
  Outlet,
  useRouterState,
} from '@tanstack/react-router';
import { A, ErrorBox, Page } from '../components/common';
import { SiteLayout } from '../components/layouts/site-layout';
import { PageSeo } from '../components/page-seo';

function RootLayout() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  return (
    <>
      <PageSeo />
      {path === '/internal' || path.startsWith('/internal/') ? (
        <Outlet />
      ) : (
        <SiteLayout />
      )}
    </>
  );
}

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: () => (
    <Page>
      <h1>Page not found.</h1>
      <A to="/">Return home</A>
    </Page>
  ),
  errorComponent: ({ error }) => (
    <Page>
      <ErrorBox error={error} />
      <A to="/">Return home</A>
    </Page>
  ),
});
