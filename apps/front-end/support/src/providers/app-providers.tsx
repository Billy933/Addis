import { Toaster } from '@mesob/ui/components';
import { MesobProvider, ThemeProvider, useTheme } from '@mesob/ui/providers';
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { queryClient } from '../lib/api-client';
import { brandThemeCss } from '../lib/brand-theme';

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return <Toaster theme={resolvedTheme} richColors closeButton />;
}

export function AppProviders({
  children,
  client = queryClient,
}: {
  children: ReactNode;
  client?: QueryClient;
}) {
  // Match the saved preference before Mesob's effects run. This also prevents
  // React StrictMode's effect replay from replacing it with the light default.
  const [initialTheme] = useState<'light' | 'dark' | 'system'>(() => {
    if (typeof window === 'undefined') {
      return 'light';
    }
    const saved = window.localStorage.getItem('theme');
    return saved === 'dark' || saved === 'system' ? saved : 'light';
  });
  return (
    <ThemeProvider attribute="class" defaultTheme={initialTheme} enableSystem>
      <style>{brandThemeCss}</style>
      <MesobProvider
        locale="en"
        defaultLanguage="en"
        supportedLanguages={[
          { key: 'en', value: 'en', label: 'English' },
          { key: 'am', value: 'am', label: 'አማርኛ' },
        ]}
      >
        <QueryClientProvider client={client}>
          {children}
          <ThemedToaster />
        </QueryClientProvider>
      </MesobProvider>
    </ThemeProvider>
  );
}
