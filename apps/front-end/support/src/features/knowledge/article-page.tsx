import { Button } from '@mesob/ui/components';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocation, useParams } from '@tanstack/react-router';
import {
  A,
  Arrow,
  ErrorBox,
  formatTime,
  Heading,
  Loading,
} from '../../components/common';
import { api, send } from '../../lib/api-client';
import type { ArticleContent } from './types';

export function Article() {
  const { slug } = useParams({ strict: false });
  const locale =
    new URLSearchParams(useLocation().searchStr).get('locale') === 'am'
      ? 'am'
      : 'en';
  const result = useQuery({
    queryKey: ['article', slug, locale],
    queryFn: () =>
      api<{ id: string; content: ArticleContent; published_at: string }>(
        `/public/articles/${slug}?locale=${locale}`,
      ),
  });
  const feedback = useMutation({
    mutationFn: (helpful: boolean) => {
      let visitor = localStorage.getItem('hex-support-visitor');
      if (!visitor) {
        visitor = crypto.randomUUID();
        localStorage.setItem('hex-support-visitor', visitor);
      }
      return send(
        `/public/articles/${result.data?.id}/feedback`,
        { helpful },
        'POST',
        { 'x-support-visitor': visitor },
      );
    },
  });
  if (result.isPending) {
    return (
      <div className="content">
        <Loading />
      </div>
    );
  }
  if (result.error) {
    return (
      <div className="content">
        <ErrorBox error={result.error} />
      </div>
    );
  }
  if (!result.data) {
    return null;
  }
  const { content, published_at } = result.data;
  return (
    <article className="content article-page">
      <A className="text-link" to={`/knowledge?view=faq&locale=${locale}`}>
        ← FAQ
      </A>
      <Heading eyebrow={content.category} title={content.title}>
        {content.summary}
      </Heading>
      <p className="meta">Last published {formatTime(published_at)}</p>
      <div className="prose-content" lang={locale}>
        <p>{content.body}</p>
      </div>
      {content.videoUrl && (
        <a
          className="button-link secondary"
          href={content.videoUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Watch the tutorial <Arrow />
        </a>
      )}
      <div className="article-feedback">
        <span>Was this helpful?</span>
        <Button
          size="sm"
          variant="outline"
          disabled={feedback.isPending}
          onClick={() => feedback.mutate(true)}
        >
          Yes
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={feedback.isPending}
          onClick={() => feedback.mutate(false)}
        >
          Not yet
        </Button>
        {feedback.isSuccess && <span>Thanks for your feedback.</span>}
      </div>
      <ErrorBox error={feedback.error} />
      <A className="text-link" to="/tickets/new">
        Still need help? Contact support <Arrow />
      </A>
    </article>
  );
}
