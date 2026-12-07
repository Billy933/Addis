import type { FaqEntry } from '@hex-support/contracts';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@mesob/ui/components';
import { A, Arrow } from '../../components/common';

export function FaqList({ items }: { items: FaqEntry[] }) {
  return (
    <Accordion className="faq-list" variant="separated" multiple>
      {items.map((item) => (
        <AccordionItem key={`${item.locale}:${item.slug}`} value={item.slug}>
          <AccordionTrigger>{item.question}</AccordionTrigger>
          <AccordionContent keepMounted>
            <div className="faq-answer" lang={item.locale}>
              {item.answer}
            </div>
            <div className="faq-links">
              <A
                className="text-link"
                to={`/articles/${encodeURIComponent(item.slug)}?locale=${item.locale}`}
              >
                Read full answer <Arrow />
              </A>
              {item.videoUrl.startsWith('https://') && (
                <a
                  className="text-link"
                  href={item.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Watch tutorial <Arrow />
                </a>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
