import { useCms, CmsHeading } from '../cms/website-content';
import { Card, ThemeIcon } from '@mesob/ui/components';
import { IconBook, IconTicket } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { A, Arrow, categoryIcons, Search } from '../../components/common';
import { api } from '../../lib/api-client';
import { HomeFaq } from '../knowledge/home-faq';
import type { ArticleSummary, Category } from '../knowledge/types';

export function Home() {
  const cms = useCms();
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<Category[]>('/public/categories'),
  });
  const articles = useQuery({
    queryKey: ['popular-articles'],
    queryFn: () => api<{ items: ArticleSummary[] }>('/public/articles'),
  });
  const publishedCategories =
    categories.data?.filter((category) => category.articles > 0) ?? [];
  const publishedArticles = articles.data?.items ?? [];
  const hasKnowledge =
    publishedCategories.length > 0 || publishedArticles.length > 0;
  const shortcuts = [
    {
      to: '/knowledge',
      icon: IconBook,
      title: cms('help.find.title.text', 'Find your answer'),
      description: cms(
        'help.find.description.text',
        'Explore guides and how-tos',
      ),
      visible: hasKnowledge,
    },
    {
      to: '/tickets/new',
      icon: IconTicket,
      title: cms('help.request.title.text', 'Submit a ticket'),
      description: cms(
        'help.request.description.text',
        'Share your company details. No account needed.',
      ),
      visible: true,
    },
  ].filter((item) => item.visible);
  return (
    <>
      <section className="hero">
        <div className="hero-orbit" />
        <p className="eyebrow">
          {cms('home-page.001.text', 'THE HEX HELP CENTER')}
        </p>
        <CmsHeading cmsKey="home-page.002.heading" as="h1">
          {cms('home-page.003.text', 'A little help.')}
          <br />
          {cms('home-page.004.text', 'A lot of ')}
          <em>{cms('home-page.005.text', 'possibility.')}</em>
        </CmsHeading>
        <p>
          {cms(
            'home-page.006.text',
            'Answers when you need them. People when it matters.',
          )}
          <br />
          {cms('home-page.007.text', 'Let’s keep your business moving.')}
        </p>
        {hasKnowledge && (
          <Search
            onSearch={(q) => {
              location.href = `/knowledge?q=${encodeURIComponent(q)}`;
            }}
          />
        )}
        {publishedCategories.length > 0 && (
          <div className="popular">
            {cms('home-page.008.text', 'Browse:')}{' '}
            {publishedCategories.slice(0, 3).map((category) => (
              <A
                key={category.slug}
                to={`/knowledge?category=${category.slug}`}
              >
                {category.name}
              </A>
            ))}
          </div>
        )}
      </section>
      <div className="content">
        <section className={`quick-links ${hasKnowledge ? 'two-columns' : ''}`}>
          {shortcuts.map(({ to, icon: Glyph, title, description }) => {
            return (
              <A key={to} to={to} className="quick-link">
                <Card className="quick-card">
                  <ThemeIcon size="lg" variant="light">
                    <Glyph size={23} stroke={1.25} />
                  </ThemeIcon>
                  <span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </span>
                  <Arrow />
                </Card>
              </A>
            );
          })}
        </section>
        {publishedCategories.length > 0 && (
          <section>
            <div className="section-heading">
              <div>
                <CmsHeading cmsKey="home-page.009.heading" as="h2">
                  {cms('home-page.010.text', 'A good place to start')}
                </CmsHeading>
                <p>
                  {cms(
                    'home-page.011.text',
                    'A little guidance for every part of your Hex experience.',
                  )}
                </p>
              </div>
              <A
                className="text-link"
                to={cms('home-page.012.to', '/knowledge')}
              >
                {cms('home-page.013.text', 'Explore all guides ')}
                <Arrow />
              </A>
            </div>
            <div className="category-grid">
              {publishedCategories.map((category) => {
                const Icon = categoryIcons[category.slug] || IconBook;
                return (
                  <A
                    className="category-link"
                    key={category.slug}
                    to={`/knowledge?category=${category.slug}`}
                  >
                    <Card className="category-card">
                      <ThemeIcon size="lg" variant="light" className="mb-5">
                        <Icon size={22} stroke={1.25} />
                      </ThemeIcon>
                      <CmsHeading cmsKey="home-page.014.heading" as="h3">
                        {category.name}
                      </CmsHeading>
                      <p>{category.description}</p>
                      <div>
                        <small>
                          {category.articles}
                          {cms('home-page.015.text', 'guides')}
                        </small>
                        <Arrow />
                      </div>
                    </Card>
                  </A>
                );
              })}
            </div>
          </section>
        )}
        <HomeFaq />
        <div
          className={`lower-grid ${!publishedArticles.length ? 'single-column' : ''}`}
        >
          {publishedArticles.length > 0 && (
            <section>
              <div className="section-heading">
                <div>
                  <CmsHeading cmsKey="home-page.016.heading" as="h2">
                    {cms('home-page.017.text', 'A few helpful reads')}
                  </CmsHeading>
                  <p>
                    {cms(
                      'home-page.018.text',
                      'Guidance for the work you do every day.',
                    )}
                  </p>
                </div>
              </div>
              <div className="article-list">
                {publishedArticles.slice(0, 4).map((article) => (
                  <A
                    key={article.id}
                    className="article-row"
                    to={`/articles/${article.slug}?locale=${article.locale}`}
                  >
                    <IconBook size={17} stroke={1.25} />
                    {article.title}
                    <Arrow />
                  </A>
                ))}
              </div>
            </section>
          )}
          <Card className="help-card">
            <ThemeIcon size="lg" variant="light" className="mb-5">
              <IconTicket size={22} stroke={1.25} />
            </ThemeIcon>
            <CmsHeading cmsKey="home-page.019.heading" as="h2">
              {cms('home-page.020.text', 'Every question matters.')}
            </CmsHeading>
            <p>
              {cms(
                'home-page.021.text',
                'Big question or small roadblock, start a conversation with Hex support.',
              )}
            </p>
            <A
              className="button-link"
              to={cms('home-page.022.to', '/tickets/new')}
            >
              {cms('home-page.023.text', 'Get in touch ')}
              <Arrow />
            </A>
            <small>
              {cms(
                'home-page.024.text',
                'Submit with your company details. No sign-in required.',
              )}
            </small>
          </Card>
        </div>
      </div>
    </>
  );
}
