import { buildTheme, type ThemeConfig } from '@mesob/ui/lib/theme-config';

// Match Hex dashboard's defaultDashboardTheme, including Mesob's derived colors.
export const brandTheme = {
  style: 'vega',
  color: '#2563eb',
  baseColor: 'zinc',
  radius: 'default',
} satisfies ThemeConfig;

const themes = buildTheme(brandTheme);
const variables = (values: Record<string, string>) =>
  Object.entries(values)
    .map(([key, value]) => `--${key}: ${value};`)
    .join(' ');

export const brandThemeCss = `:root, :host { ${variables(themes.light)} } .dark { ${variables(themes.dark)} }`;
