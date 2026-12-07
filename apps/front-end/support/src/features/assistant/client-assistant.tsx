import { lazy, Suspense, useEffect, useState } from 'react';

const Assistant = lazy(() =>
  import('./ask-hex').then((module) => ({ default: module.AskHex })),
);

export function ClientAssistant() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  // Mesob's dialog measures the visual viewport and needs a browser window.
  return mounted ? (
    <Suspense fallback={null}>
      <Assistant />
    </Suspense>
  ) : null;
}
