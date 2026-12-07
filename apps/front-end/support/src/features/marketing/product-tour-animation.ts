import * as helpers from '../../vendor/taste/lib.js';
import mountPinnedChapters from '../../vendor/taste/pinned-chapters/moment.js';

// Static module imports let Vite transform development requests and bundle the
// vendor code into the lazy production chunk. The vendor sources stay unchanged.
export function mountProductTour(host: HTMLElement) {
  const instance = mountPinnedChapters(
    host,
    {},
    {
      reduced: helpers.still,
      scrub: helpers.scrub,
    },
  );
  host.dataset.momentMounted = '1';
  const still = helpers.stillWhy();
  if (still) host.dataset.momentStill = still;
  return {
    destroy() {
      instance.destroy?.();
      delete host.dataset.momentMounted;
      delete host.dataset.momentStill;
    },
  };
}
