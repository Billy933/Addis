import type { BlogContent } from '@hex-support/contracts';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { A, ErrorBox, Loading } from '../../components/common';
import { api } from '../../lib/api-client';
import { ContentBlocks } from './blocks';
import { CmsHeading, useCms } from './website-content';
import './cms.css';
export type PublicPost = {
  id: string;
  content: BlogContent;
  published_at: string;
};
type Summary = Pick<
  BlogContent,
  'slug' | 'title' | 'summary' | 'cover' | 'coverAlt' | 'author' | 'category'
> & { id: string; published_at: string };
export function BlogPostView({ post }: { post: PublicPost }) {
  const { content } = post;
  return (
    <article className="cms-blog-post wrap" lang={content.locale}>
      <A to={`/blog${content.locale === 'am' ? '?locale=am' : ''}`}>← Blog</A>
      <p className="marketing-kicker">{content.category}</p>
      <h1>{content.title}</h1>
      <p className="cms-blog-summary">{content.summary}</p>
      <p className="cms-blog-byline">
        {content.author} ·{' '}
        <time dateTime={post.published_at}>
          {new Date(post.published_at).toLocaleDateString('en-GB', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            timeZone: 'UTC',
          })}
        </time>
      </p>
      {content.cover && (
        <img
          className="cms-blog-cover"
          src={content.cover}
          alt={content.coverAlt}
        />
      )}
      <ContentBlocks blocks={content.blocks} />
    </article>
  );
}
export function BlogIndex() {
  const cms = useCms();
  const [page, setPage] = useState(1);
  const locale =
    new URLSearchParams(useLocation().searchStr).get('locale') === 'am'
      ? 'am'
      : 'en';
  const posts = useQuery({
    queryKey: ['blog', locale, page],
    queryFn: () =>
      api<{ items: Summary[]; total: number; page: number }>(
        `/public/blog?locale=${locale}&page=${page}`,
      ),
  });
  return (
    <div className="cms-blog-index wrap">
      <p className="marketing-kicker">
        {cms('blog.eyebrow.text', 'From Addissystems')}
      </p>
      <CmsHeading cmsKey="blog.heading" as="h1">
        {cms('blog.title.text', 'News, ideas and practical guidance.')}
      </CmsHeading>
      <p>{cms('blog.intro.text', 'Updates and insights for your business.')}</p>
      <div className="cms-language-links">
        <A to="/blog">English</A>
        <A to="/blog?locale=am">አማርኛ</A>
      </div>
      {posts.isPending ? <Loading /> : <ErrorBox error={posts.error} />}
      {posts.data && !posts.data.items.length && <p>No posts published yet.</p>}
      <div className="cms-blog-grid">
        {posts.data?.items.map((post) => (
          <article key={post.id}>
            {post.cover && (
              <A to={`/blog/${post.slug}?locale=${locale}`}>
                <img src={post.cover} alt={post.coverAlt} loading="lazy" />
              </A>
            )}
            <p className="marketing-kicker">{post.category}</p>
            <h2>
              <A to={`/blog/${post.slug}?locale=${locale}`}>{post.title}</A>
            </h2>
            <p>{post.summary}</p>
            <small>{post.author}</small>
          </article>
        ))}
      </div>
      {posts.data && posts.data.total > 12 && (
        <div className="cms-actions">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          <span>Page {page}</span>
          <button
            type="button"
            disabled={page * 12 >= posts.data.total}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
export function BlogPost() {
  const { slug } = useParams({ strict: false });
  const locale =
    new URLSearchParams(useLocation().searchStr).get('locale') === 'am'
      ? 'am'
      : 'en';
  const post = useQuery({
    queryKey: ['blog-post', slug, locale],
    queryFn: () => api<PublicPost>(`/public/blog/${slug}?locale=${locale}`),
  });
  if (post.isPending)
    return (
      <div className="wrap">
        <Loading />
      </div>
    );
  if (post.error)
    return (
      <div className="wrap">
        <ErrorBox error={post.error} />
      </div>
    );
  return <BlogPostView post={post.data} />;
}
