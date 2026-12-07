import { useEffect, useRef } from 'react';
import buyers from '../../assets/addissystems/buyers.webp';
import inventory from '../../assets/addissystems/inventory.webp';

export function ProductTour() {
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
          <p className="marketing-kicker">Your work, connected</p>
          <h2 id="product-title">From your counter to your finance team.</h2>
          <ol className="mo-pc__steps">
            <li className="mo-pc__step">
              <h3>
                <span>01</span> Keep your products in view
              </h3>
              <p>
                Find items, review prices and work through your checkout from
                one workspace.
              </p>
              <figure className="mo-pc__visual">
                <img
                  src={inventory}
                  alt="Addissystems product inventory and point-of-sale workspace"
                  width={1600}
                  height={900}
                  loading="lazy"
                />
              </figure>
            </li>
            <li className="mo-pc__step">
              <h3>
                <span>02</span> Know the buyer behind the invoice
              </h3>
              <p>
                Keep buyer records, TINs and account status close to the
                transaction.
              </p>
              <figure className="mo-pc__visual">
                <img
                  src={buyers}
                  alt="Addissystems buyer records alongside inventory and point-of-sale screens"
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
