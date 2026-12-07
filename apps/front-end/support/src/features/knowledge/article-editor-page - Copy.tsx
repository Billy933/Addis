import {
  Button,
  Checkbox,
  Input,
  NativeSelectBase,
  Textarea,
} from '@mesob/ui/components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import {
  ErrorBox,
  Field,
  formatTime,
  Guard,
  Heading,
  Loading,
} from '../../components/common';
import { api, send } from '../../lib/api-client';
import type { ArticleEdit, Category } from './types';

export function ArticleEditor() {
  const { id } = useParams({ strict: false });
  const isNew = !id;
  const cache = useQueryClient();
  const article = useQuery({
    queryKey: ['edit-article', id],
    queryFn: () => api<ArticleEdit>(`/agent/articles/${id}`),
    enabled: !isNew,
  });
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<Category[]>('/public/categories'),
  });
  const [isFaq, setIsFaq] = useState(false);
  const savedArticle = article.data;
  useEffect(() => {
    setIsFaq(Boolean(savedArticle?.is_faq));
  }, [savedArticle]);
  const [preview, setPreview] = useState<{
    title: string;
    body: string;
    summary: string;
  } | null>(null);
  const mutation = useMutation({
    mutationFn: (form: FormData) => {
      const input = Object.fromEntries(form.entries());
      return send<{ id?: string }>(
        `/agent/articles${isNew ? '' : `/${id}`}`,
        { ...input, isFaq, version: article.data?.version },
        isNew ? 'POST' : 'PUT',
      );
    },
    onSuccess: (result) => {
      if (isNew) {
        location.assign(`/internal/knowledge/${result.id}`);
      } else {
        cache.invalidateQueries({ queryKey: ['edit-article', id] });
      }
      for (const key of [
        'articles',
        'categories',
        'faqs',
        'popular-articles',
        'admin-articles',
      ]) {
        cache.invalidateQueries({ queryKey: [key] });
      }
    },
  });
  if (!isNew && article.isPending) {
    return <Loading />;
  }
  const item = article.data;
  return (
    <Guard staff roles={['editor', 'manager', 'admin']}>
      <Heading
        eyebrow={isFaq ? 'FAQ EDITOR' : 'ARTICLE EDITOR'}
        title={
          isNew
            ? 'A new answer starts here.'
            : `Edit: ${item?.title || 'article'}`
        }
      >
        Draft edits preserve the last published content. Publishing replaces the
        public revision.
      </Heading>
      <ErrorBox error={article.error || mutation.error} />
      <form
        key={`${id}-${item?.version}`}
        className="panel"
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate(new FormData(event.currentTarget));
        }}
      >
        <div className="faq-editor-choice">
          <Checkbox
            id="article-is-faq"
            checked={isFaq}
            onCheckedChange={(checked) => setIsFaq(Boolean(checked))}
          />
          <label htmlFor="article-is-faq">Display this article as an FAQ</label>
          <p className="meta">
            Use the title as the question and the content as its answer. Only
            the published revision is public.
          </p>
        </div>
        <Field label={isFaq ? 'Question' : 'Title'}>
          <Input
            name="title"
            defaultValue={item?.title}
            minLength={3}
            maxLength={200}
            required
          />
        </Field>
        <div className="form-row">
          <Field label="URL slug">
            <Input
              name="slug"
              defaultValue={item?.slug}
              readOnly={!isNew}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              required
            />
          </Field>
          <Field label="Language">
            <NativeSelectBase
              name="locale"
              defaultValue={item?.locale || 'en'}
              disabled={!isNew}
            >
              <option value="en">English</option>
              <option value="am">አማርኛ</option>
            </NativeSelectBase>
            {!isNew && (
              <input type="hidden" name="locale" value={item?.locale || 'en'} />
            )}
          </Field>
        </div>
        <Field label="Category">
          <NativeSelectBase
            name="category"
            defaultValue={item?.category}
            required
          >
            {categories.data?.map((category) => (
              <option value={category.slug} key={category.slug}>
                {category.name}
              </option>
            ))}
          </NativeSelectBase>
        </Field>
        <Field label={isFaq ? 'Summary (optional)' : 'Summary'}>
          <Textarea
            name="summary"
            defaultValue={item?.summary}
            rows={2}
            maxLength={500}
            required={!isFaq}
          />
        </Field>
        <Field
          label={isFaq ? 'Answer' : 'Article content'}
          hint="Use clear paragraphs. Text is safely displayed without executing HTML."
        >
          <Textarea
            name="body"
            defaultValue={item?.body}
            rows={16}
            minLength={isFaq ? 1 : 20}
            maxLength={isFaq ? 10000 : 100000}
            required
          />
        </Field>
        <Field label="Video tutorial link (optional)">
          <Input
            name="videoUrl"
            type="url"
            placeholder="https://…"
            defaultValue={item?.video_url}
          />
        </Field>
        <Field label="Publication state">
          <NativeSelectBase name="state" defaultValue={item?.state || 'draft'}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </NativeSelectBase>
        </Field>
        {mutation.isSuccess && <p className="success-text">Article saved.</p>}
        <Button
          type="submit"
          disabled={
            mutation.isPending ||
            article.isError ||
            categories.isPending ||
            categories.isError
          }
        >
          {mutation.isPending ? 'Saving…' : isFaq ? 'Save FAQ' : 'Save article'}
        </Button>
      </form>
      {item && item.revisions.length > 0 && (
        <section className="panel">
          <h2>Revision history</h2>
          {item.revisions.map((revision) => (
            <div className="row-between" key={revision.id}>
              <span>{formatTime(revision.created_at)}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPreview(revision.content)}
              >
                Read revision
              </Button>
            </div>
          ))}
          {preview && (
            <div className="revision-preview">
              <h3>{preview.title}</h3>
              <p>{preview.summary}</p>
              <p>{preview.body}</p>
              <Button variant="outline" onClick={() => setPreview(null)}>
                Close preview
              </Button>
            </div>
          )}
        </section>
      )}
    </Guard>
  );
}
