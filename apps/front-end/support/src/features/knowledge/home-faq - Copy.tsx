import type { FaqEntry } from '@hex-support/contracts';
import { useQuery } from '@tanstack/react-query';
import { A, Arrow } from '../../components/common';
import { api } from '../../lib/api-client';
import { FaqList } from './faq-list';

export function HomeFaq({ className = '' }: { className?: string }) {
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
          <h2 id="home-faq-title">Frequently asked questions</h2>
          <p>Quick answers to common questions about Hex.</p>
        </div>
        <A className="text-link" to="/knowledge?view=faq">
          View all FAQs <Arrow />
        </A>
      </div>
      <FaqList items={faqs.data.items} />
    </section>
  );
}
