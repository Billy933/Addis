import type { scrub } from '../lib.js';

export default function mountPinnedChapters(
  root: HTMLElement,
  options: Record<string, unknown>,
  helpers: { reduced(): boolean; scrub: typeof scrub },
): { destroy?: () => void };
