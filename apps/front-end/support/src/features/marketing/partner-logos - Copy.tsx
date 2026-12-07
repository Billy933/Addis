import { useState } from 'react';

const files = import.meta.glob<string>(
  '../../../../../../logos/*.{png,PNG,jpg,JPG,jpeg,JPEG,svg,SVG,webp,WEBP,avif,AVIF}',
  { eager: true, query: '?url', import: 'default' },
);

const partners = Object.entries(files)
  .sort(([first], [second]) => first.localeCompare(second))
  .map(([path, src]) => ({
    src,
    name: (path.split('/').pop() ?? 'Partner')
      .replace(/\.[^.]+$/, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\s+logo$/i, ''),
  }));

export function PartnerLogos() {
  const [paused, setPaused] = useState(false);
  if (!partners.length) return null;

  return (
    <section className="partner-logos" aria-labelledby="partners-title">
      <div className="wrap partner-logos-heading">
        <h2 id="partners-title">Our partners</h2>
        <button
          type="button"
          className="partner-logos-toggle"
          aria-pressed={paused}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? 'Resume scrolling' : 'Pause scrolling'}
        </button>
      </div>
      <div className="partner-logos-window" data-paused={paused}>
        <div className="partner-logos-track">
          {[0, 1].map((copy) => (
            <ul className="partner-logos-group" key={copy} aria-hidden={copy === 1 ? true : undefined}>
              {partners.map(({ src, name }) => (
                <li className="partner-logos-item" key={src}>
                  <img src={src} alt={copy === 0 ? name : ''} width={176} height={72} loading="lazy" decoding="async" />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}