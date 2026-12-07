import { useCms, CmsHeading } from '../cms/website-content';
import type { FaqEntry } from '@hex-support/contracts';
import { Button, NativeSelectBase } from '@mesob/ui/components';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from '@tanstack/react-router';
import { useState } from 'react';
import {
  A,
  Arrow,
  Empty,
  ErrorBox,
  Heading,
  Loading,
  Pager,
  Search,
  StatusBadge,
} from '../../components/common';
import { api } from '../../lib/api-client';
import { FaqList } from './faq-list';
import type { ArticleSummary, Category } from './types';

export function Knowledge() {
  const cms = useCms();
  const params = new URLSearchParams(useLocation().searchStr);
  const [view, setView] = useState(
    params.get('view') === 'faq' ? 'faq' : 'all',
  );
  const [q, setQ] = useState(params.get('q') || '');
  const [category, setCategory] = useState(params.get('category') || '');
  const [locale, setLocale] = useState(
    params.get('locale') === 'am' ? 'am' : 'en',
  );
  const [page, setPage] = useState(
    Math.max(1, Number(params.get('page') || 1)),
  );
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<Category[]>('/public/categories'),
  });
  const result = useQuery({
    queryKey: ['articles', q, category, locale, page],
    enabled: view === 'all',
    queryFn: () =>
      api<{ items: ArticleSummary[]; total: number }>(
        `/public/articles?${new URLSearchParams({ q, category, locale, page: String(page) })}`,
      ),
  });
  const faqs = useQuery({
    queryKey: ['faqs', 'knowledge', q, category, locale, page],
    enabled: view === 'faq',
    queryFn: () =>
      api<{ items: FaqEntry[]; total: number }>(
        `/public/faqs?${new URLSearchParams({ q, category, locale, page: String(page) })}`,
      ),
  });
  const active = view === 'faq' ? faqs : result;
  return (
    <div className="content">
      <Heading
        cmsHeadingKey="knowledge-main.heading"
        eyebrow={cms('knowledge-page.extra.1.eyebrow', 'SELF-SERVICE SUPPORT')}
        title={cms('knowledge-page.001.title', 'FAQ')}
      >
        {cms(
          'knowledge-page.002.text',
          'Practical guides and quick answers for your work with Hex.',
        )}
      </Heading>
      <fieldset className="content-kind-switch">
        <legend className="sr-only">
          {cms('knowledge-page.003.text', 'Content type')}
        </legend>
        <Button
          variant={view === 'all' ? 'default' : 'outline'}
          aria-pressed={view === 'all'}
          onClick={() => {
            setView('all');
            setPage(1);
          }}
        >
          {cms('knowledge-page.004.text', 'All content')}
        </Button>
        <Button
          variant={view === 'faq' ? 'default' : 'outline'}
          aria-pressed={view === 'faq'}
          onClick={() => {
            setView('faq');
            setPage(1);
          }}
        >
          {cms('knowledge-page.005.text', 'FAQs')}
        </Button>
      </fieldset>
      <Search
        initial={q}
        onSearch={(value) => {
          setQ(value);
          setPage(1);
        }}
      />
      <div className="filter-bar">
        <label htmlFor="knowledge-language">
          {cms('knowledge-page.006.text', 'Language')}{' '}
          <NativeSelectBase
            id="knowledge-language"
            value={locale}
            onChange={(event) => {
              setLocale(event.target.value);
              setPage(1);
            }}
          >
            <option value="en">
              {cms('knowledge-page.007.text', 'English')}
            </option>
            <option value="am">{cms('knowledge-page.008.text', 'አማርኛ')}</option>
          </NativeSelectBase>
        </label>
        <Button
          variant={!category ? 'default' : 'outline'}
          size="sm"
          onClick={() => {
            setCategory('');
            setPage(1);
          }}
        >
          {cms('knowledge-page.009.text', 'All categories')}
        </Button>
        {categories.data?.map((item) => (
          <Button
            key={item.slug}
            variant={category === item.slug ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setCategory(item.slug);
              setPage(1);
            }}
          >
            {item.name}
          </Button>
        ))}
      </div>
      <ErrorBox error={active.error} />
      {active.isPending ? (
        <Loading />
      ) : active.data?.items.length ? (
        <>
          {view === 'faq' ? (
            <FaqList items={faqs.data?.items ?? []} />
          ) : (
            <div className="results">
              {result.data?.items.map((article) => (
                <A
                  className="result-card"
                  key={article.id}
                  to={`/articles/${article.slug}?locale=${locale}`}
                >
                  <StatusBadge value={article.category} />
                  {article.is_faq && <StatusBadge value="FAQ" />}
                  <CmsHeading cmsKey="knowledge-page.010.heading" as="h2">
                    {article.title} <Arrow />
                  </CmsHeading>
                  <p>{article.summary}</p>
                </A>
              ))}
            </div>
          )}
          <Pager
            page={page}
            total={active.data.total}
            size={20}
            onChange={setPage}
          />
        </>
      ) : (
        <Empty
          title={
            view === 'faq'
              ? 'No published FAQs match your search.'
              : 'No matching guides yet.'
          }
        >
          <p>
            {cms(
              'knowledge-page.011.text',
              'Try another search or send your question to support.',
            )}
          </p>
          <A
            className="button-link"
            to={cms('knowledge-page.012.to', '/tickets/new')}
          >
            {cms('knowledge-page.013.text', 'Ask support ')}
            <Arrow />
          </A>
        </Empty>
      )}
    </div>
  );
}
