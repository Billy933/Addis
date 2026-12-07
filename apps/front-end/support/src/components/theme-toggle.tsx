import { Button } from '@mesob/ui/components';
import { useTheme } from '@mesob/ui/providers';
import { IconMoon, IconSun } from '@tabler/icons-react';

// Mesob 0.6.34's bundled ThemeToggle has a separate, private theme context.
// Use the hook from the same entry point as our ThemeProvider, as Hex does.
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const Icon = isDark ? IconSun : IconMoon;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
    >
      <Icon size={20} stroke={1.25} />
    </Button>
  );
}
