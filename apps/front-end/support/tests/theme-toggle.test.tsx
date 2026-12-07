import assert from 'node:assert/strict';
import test from 'node:test';
import { ThemeProvider } from '@mesob/ui/providers';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeToggle } from '../src/components/theme-toggle';

for (const theme of ['light', 'dark'] as const) {
  test(`Theme toggle shares the application provider in ${theme} mode`, () => {
    const html = renderToStaticMarkup(
      <ThemeProvider defaultTheme={theme}>
        <ThemeToggle />
      </ThemeProvider>,
    );
    assert.match(html, /type="button"/);
    assert.match(
      html,
      new RegExp(
        `aria-label="Switch to ${theme === 'light' ? 'dark' : 'light'} mode"`,
      ),
    );
    assert.doesNotMatch(html, /useTheme must be used within ThemeProvider/);
  });
}
