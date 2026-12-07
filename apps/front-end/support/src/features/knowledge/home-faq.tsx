import { useCms, CmsHeading } from '../cms/website-content';
import type { FaqEntry } from '@hex-support/contracts';
import { useQuery } from '@tanstack/react-query';
import { A, Arrow } from '../../components/common';
import { api } from '../../lib/api-client';
import { FaqList } from './faq-list';

export function HomeFaq({ className = '' }: { className?: string }) {
  const cms = useCms();
  const faqs = useQuery({
    queryKey: ['faqs', 'home'],
    queryFn: () => api<{ items: FaqEntry[] }>('/public/faqs?limit=5'),
  });
  if (!faqs.data?.items.length) {
    return null;
  }
  return (
    <section
      className={`home-faq ${className}`}
      aria-labelledby="home-faq-title"
    >
      <div className="section-heading">
        <div>
          <CmsHeading cmsKey="home-faq.001.heading" as="h2" id="home-faq-title">
            {cms('home-faq.002.text', 'Frequently asked questions')}
          </CmsHeading>
          <p>
            {cms(
              'home-faq.003.text',
              'Quick answers to common questions about Hex.',
            )}
          </p>
        </div>
        <A
          className="text-link"
          to={cms('home-faq.004.to', '/knowledge?view=faq')}
        >
          {cms('home-faq.005.text', 'View all FAQs ')}
          <Arrow />
        </A>
      </div>
      <FaqList items={faqs.data.items} />
    </section>
  );
}
