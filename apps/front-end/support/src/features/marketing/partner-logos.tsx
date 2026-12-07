import { useCms, CmsHeading, useCmsData } from '../cms/website-content';
const files = import.meta.glob<string>(
  '../../../../../../LOGOS/*.{png,PNG,jpg,JPG,jpeg,JPEG,svg,SVG,webp,WEBP,avif,AVIF}',
  { eager: true, query: '?url', import: 'default' },
);

const partnerNames: Record<string, string> = {
  'photo_2025-10-30_10-36-21.jpg': 'Green Construction',
  'photo_2026-12-02_11-15-22.jpg': 'Lampros Trading',
  'photo_2026-12-02_11-16-04.jpg': 'Beaman Piping Solutions',
};

export const partners = Object.entries(files)
  .sort(([first], [second]) => first.localeCompare(second))
  .map(([path, src]) => ({
    src,
    name:
      partnerNames[path.split('/').pop() ?? ''] ??
      (path.split('/').pop() ?? 'Partner')
        .replace(/\.[^.]+$/, '')
        .replace(/[-_]+/g, ' ')
        .replace(/\s+logo$/i, ''),
  }));

export function PartnerLogos() {
  const cms = useCms();
  const cmsPartners = useCmsData('partner-data', partners);
  if (!partners.length) return null;

  return (
    <section className="partner-logos" aria-labelledby="partners-title">
      <div className="wrap partner-logos-heading">
        <CmsHeading
          cmsKey="partner-logos.001.heading"
          as="h2"
          id="partners-title"
        >
          {cms('partner-logos.002.text', 'Our partners')}
        </CmsHeading>
      </div>
      <div className="partner-logos-window">
        <div className="partner-logos-track">
          {[0, 1].map((copy) => (
            <ul
              className="partner-logos-group"
              key={copy}
              aria-hidden={copy === 1 ? true : undefined}
            >
              {cmsPartners.map(({ src, name }) => (
                <li className="partner-logos-item" key={src}>
                  <img
                    src={src}
                    alt={copy === 0 ? name : ''}
                    width={176}
                    height={72}
                    loading="lazy"
                    decoding="async"
                  />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
