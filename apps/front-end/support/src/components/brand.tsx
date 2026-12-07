import { useCms, CmsHeading } from '../features/cms/website-content';
import { A } from './common';

export function Brand({ to = '/' }: { to?: string }) {
  const cms = useCms();
  return (
    <A to={to} className="unified-brand">
      <img
        src={cms('brand.001.src', '/brand/addissystems.png')}
        alt={cms('brand.002.alt', '')}
        width={37}
        height={37}
      />
      <span>
        {cms('brand.003.text', 'Addis')}
        <span>{cms('brand.004.text', 'systems')}</span>
      </span>
    </A>
  );
}
