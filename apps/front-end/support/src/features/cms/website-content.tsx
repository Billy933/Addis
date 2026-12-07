import {
  cmsUrl,
  type WebsiteContent,
  websiteContentSchema,
} from '@hex-support/contracts';
import { useQuery } from '@tanstack/react-query';
import {
  createContext,
  createElement,
  type HTMLAttributes,
  type ReactNode,
  useContext,
  useMemo,
} from 'react';
import { api } from '../../lib/api-client';

export const emptyWebsite: WebsiteContent = {
  values: {},
  headings: {},
  seo: {},
};
export const WebsitePreview = createContext<WebsiteContent | null>(null);
export const CmsDemoMode = createContext(false);
export function useWebsite() {
  const preview = useContext(WebsitePreview);
  const query = useQuery({
    queryKey: ['cms', 'website'],
    queryFn: () => api<WebsiteContent>('/public/cms/website'),
    enabled: !preview,
    retry: false,
    staleTime: 30_000,
  });
  const parsed = useMemo(
    () => websiteContentSchema.safeParse(query.data),
    [query.data],
  );
  return preview || (parsed.success ? parsed.data : emptyWebsite);
}
export function useCms() {
  const website = useWebsite();
  return (key: string, fallback: string) => {
    const value = website.values[key];
    if (value === undefined) return fallback;
    if (
      /\.(src|href|to)$/.test(key) &&
      (!value || !cmsUrl.safeParse(value).success)
    )
      return fallback;
    return value;
  };
}
export function useCmsData<T>(prefix: string, defaults: T): T {
  const cms = useCms();
  const visit = (value: unknown, key: string): unknown => {
    if (key.endsWith('.icon')) return value;
    if (typeof value === 'string') {
      if (prefix === 'plan-data' && key.endsWith('.name')) return value;
      const kind =
        prefix === 'navigation' && key.endsWith('.0')
          ? 'to'
          : /\.(src|href|to)$/.test(key)
            ? key.split('.').pop()
            : 'text';
      return cms(`${key}.${kind}`, value);
    }
    if (Array.isArray(value))
      return value.map((entry, index) => visit(entry, `${key}.${index}`));
    if (value && typeof value === 'object')
      return Object.fromEntries(
        Object.entries(value).map(([name, entry]) => [
          name,
          visit(entry, `${key}.${name}`),
        ]),
      );
    return value;
  };
  return visit(defaults, prefix) as T;
}
export function CmsHeading({
  cmsKey,
  as,
  children,
  ...props
}: HTMLAttributes<HTMLHeadingElement> & {
  cmsKey: string;
  as: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  children?: ReactNode;
}) {
  const website = useWebsite();
  return createElement(website.headings[cmsKey] || as, props, children);
}
