import { Card, ThemeIcon } from '@mesob/ui/components';
import { IconBook, IconTicket } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { A, Arrow, categoryIcons, Search } from '../../components/common';
import { api } from '../../lib/api-client';
import { HomeFaq } from '../knowledge/home-faq';
import type { ArticleSummary, Category } from '../knowledge/types';

export function Home() {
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
      title: 'Find your answer',
      description: 'Explore guides and how-tos',
      visible: hasKnowledge,
    },
    {
      to: '/tickets/new',
      icon: IconTicket,
      title: 'Submit a ticket',
      description: 'Share your company details. No account needed.',
      visible: true,
    },
  ].filter((item) => item.visible);
  return (
    <>
      <section className="hero">
        <div className="hero-orbit" />
        <p className="eyebrow">THE HEX HELP CENTER</p>
        <h1>
          A little help.
          <br />A lot of <em>possibility.</em>
        </h1>
        <p>
          Answers when you need them. People when it matters.
          <br />
          Let’s keep your business moving.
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
            Browse:{' '}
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
                <h2>A good place to start</h2>
                <p>A little guidance for every part of your Hex experience.</p>
              </div>
              <A className="text-link" to="/knowledge">
                Explore all guides <Arrow />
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
                      <h3>{category.name}</h3>
                      <p>{category.description}</p>
                      <div>
                        <small>{category.articles} guides</small>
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
                  <h2>A few helpful reads</h2>
                  <p>Guidance for the work you do every day.</p>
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
            <h2>Every question matters.</h2>
            <p>
              Big question or small roadblock, start a conversation with Hex
              support.
            </p>
            <A className="button-link" to="/tickets/new">
              Get in touch <Arrow />
            </A>
            <small>
              Submit with your company details. No sign-in required.
            </small>
          </Card>
        </div>
      </div>
    </>
  );
}
