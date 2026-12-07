import { hydrate } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { queryClient } from './lib/api-client';
import { AppProviders } from './providers/app-providers';
import { router } from './router';
import './styles.css';

const pageData = document.getElementById('public-page-data');
if (pageData?.textContent) {
  hydrate(queryClient, JSON.parse(pageData.textContent));
}
// Public HTML remains readable before JavaScript. Mount the interactive app with
// the same public query snapshots; theme and device-local state stay client-side.
ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </React.StrictMode>,
);
