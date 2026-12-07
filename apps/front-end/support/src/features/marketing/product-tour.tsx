import { useCms, CmsHeading } from '../cms/website-content';
import { useEffect, useRef } from 'react';
import buyers from '../../assets/addissystems/buyers.webp';
import inventory from '../../assets/addissystems/inventory.webp';

export function ProductTour() {
  const cms = useCms();
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    const host = section.current;
    if (!host) return;
    import('./product-tour-animation')
      .then(({ mountProductTour }) => {
        if (cancelled) return;
        cleanup = mountProductTour(host).destroy;
      })
      .catch(() => {
        /* The static layout keeps every product screen visible. */
      });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);
  return (
    <section
      ref={section}
      className="marketing-tour"
      id="product"
      data-moment="pinned-chapters"
      aria-labelledby="product-title"
    >
      <div className="wrap mo-pc__grid">
        <div className="mo-pc__text">
          <p className="marketing-kicker">
            {cms('product-tour.001.text', 'Your work, connected')}
          </p>
          <CmsHeading
            cmsKey="product-tour.002.heading"
            as="h2"
            id="product-title"
          >
            {cms(
              'product-tour.003.text',
              'From your counter to your finance team.',
            )}
          </CmsHeading>
          <ol className="mo-pc__steps">
            <li className="mo-pc__step">
              <CmsHeading cmsKey="product-tour.004.heading" as="h3">
                <span>{cms('product-tour.005.text', '01')}</span>
                {cms('product-tour.006.text', 'Keep your products in view')}
              </CmsHeading>
              <p>
                {cms(
                  'product-tour.007.text',
                  'Find items, review prices and work through your checkout from one workspace.',
                )}
              </p>
              <figure className="mo-pc__visual">
                <img
                  src={cms('product-tour.008.src', inventory)}
                  alt={cms(
                    'product-tour.009.alt',
                    'Addissystems product inventory and point-of-sale workspace',
                  )}
                  width={1600}
                  height={900}
                  loading="lazy"
                />
              </figure>
            </li>
            <li className="mo-pc__step">
              <CmsHeading cmsKey="product-tour.010.heading" as="h3">
                <span>{cms('product-tour.011.text', '02')}</span>
                {cms(
                  'product-tour.012.text',
                  'Know the buyer behind the invoice',
                )}
              </CmsHeading>
              <p>
                {cms(
                  'product-tour.013.text',
                  'Keep buyer records, TINs and account status close to the transaction.',
                )}
              </p>
              <figure className="mo-pc__visual">
                <img
                  src={cms('product-tour.014.src', buyers)}
                  alt={cms(
                    'product-tour.015.alt',
                    'Addissystems buyer records alongside inventory and point-of-sale screens',
                  )}
                  width={1600}
                  height={900}
                  loading="lazy"
                />
              </figure>
            </li>
          </ol>
        </div>
        <div className="mo-pc__visuals" />
      </div>
    </section>
  );
}
