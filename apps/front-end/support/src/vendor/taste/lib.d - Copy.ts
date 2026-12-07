export function still(): boolean;
export function stillWhy(): '' | 'reduced' | 'phone';
export function scrub(
  element: HTMLElement,
  update: (progress: number) => void,
  options?: { mode?: 'hold' | 'view'; margin?: string },
): { destroy(): void; update(): void };
