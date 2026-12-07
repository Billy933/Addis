import {
  type BlogContent,
  blogContentSchema,
  type CmsBlock,
  type CmsDocument,
  type CmsSeo,
  cmsSaveSchema,
  type WebsiteContent,
} from '@hex-support/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useBlocker } from '@tanstack/react-router';
import { type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { ErrorBox, Guard, Loading } from '../../components/common';
import { SiteLayout } from '../../components/layouts/site-layout';
import { useSession } from '../../hooks/use-session';
import { api, send } from '../../lib/api-client';
import { Home } from '../home/home-page';
import { ContactSales } from '../marketing/contact-page';
import { MarketingHome } from '../marketing/marketing-page';
import { ContentBlocks } from './blocks';
import { BlogPostView } from './blog';
import { type CmsField, cmsFields } from './field-catalog';
import { CmsDemoMode, emptyWebsite, WebsitePreview } from './website-content';
import './cms.css';

const blankSeo: CmsSeo = {
  title: '',
  description: '',
  keywords: '',
  image: '',
  canonical: '',
  noindex: false,
};
type DocSummary = {
  id: string;
  kind: 'website' | 'blog';
  title: string;
  slug: string;
  locale: string;
  live: boolean;
  version: number;
  updated_at: string;
};
type Revision = { id: number; action: string; created_at: string };
type DocumentWithRevisions = CmsDocument & { revisions?: Revision[] };
type Media = { id: string; name: string; alt: string; size: number };
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: Children contain the input, select or textarea, implicitly associating it with this label.
    <label className="cms-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function ImageField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [picker, setPicker] = useState(false);
  return (
    <div className="cms-image-field">
      <Field label={label}>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="/api/public/cms/media/…"
        />
      </Field>
      <button type="button" onClick={() => setPicker(true)}>
        Choose image
      </button>
      {value && <img src={value} alt="" />}
      {picker && (
        <MediaPicker
          onClose={() => setPicker(false)}
          onChoose={(url) => {
            onChange(url);
            setPicker(false);
          }}
        />
      )}
    </div>
  );
}
function MediaPicker({
  onClose,
  onChoose,
}: {
  onClose: () => void;
  onChoose: (url: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="cms-modal"
      aria-label="Choose an image"
      onCancel={onClose}
      onClose={onClose}
    >
      <div className="cms-modal-content">
        <div className="cms-actions">
          <h2>Image library</h2>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
        <MediaLibrary onChoose={onChoose} />
      </div>
    </dialog>
  );
}
export function MediaLibrary({
  onChoose,
}: {
  onChoose?: (url: string, alt: string) => void;
}) {
  const cache = useQueryClient();
  const demo = useContext(CmsDemoMode);
  const [alt, setAlt] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [copied, setCopied] = useState('');
  const media = useQuery({
    queryKey: ['cms-media'],
    queryFn: () => api<Media[]>('/agent/cms/media'),
    enabled: !demo,
  });
  const upload = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Select an image first');
      if (file.size > 5 * 1024 * 1024)
        throw new Error('Choose an image smaller than 5 MB');
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = () => reject(new Error('Could not read the file'));
        reader.readAsDataURL(file);
      });
      return send<{ url: string; alt: string }>('/agent/cms/media', {
        name: file.name,
        alt,
        base64,
      });
    },
    onSuccess: (result) => {
      cache.invalidateQueries({ queryKey: ['cms-media'] });
      setFile(null);
      setAlt('');
      if (onChoose) onChoose(result.url, result.alt);
    },
  });
  if (demo) {
    const images = [
      ...new Map(
        cmsFields
          .filter((field) => field.kind === 'src')
          .map((field) => [field.value, field]),
      ).values(),
    ];
    return (
      <>
        <p>
          Preview image library. Uploads become available when the database is
          connected.
        </p>
        <div className="cms-media-grid">
          {images.map((image) => (
            <article key={image.key}>
              <img src={image.value} alt={image.label} />
              <strong>{image.group}</strong>
              {onChoose && (
                <button
                  type="button"
                  onClick={() => onChoose(image.value, image.label)}
                >
                  Use image
                </button>
              )}
            </article>
          ))}
        </div>
      </>
    );
  }
  return (
    <>
      <form
        className="cms-upload"
        onSubmit={(e) => {
          e.preventDefault();
          upload.mutate();
        }}
      >
        <Field label="Upload image (PNG, JPEG, WebP or GIF; up to 5 MB)">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </Field>
        <Field label="Alternative text">
          <input
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
            maxLength={500}
          />
        </Field>
        <button type="submit" disabled={!file || upload.isPending}>
          {upload.isPending ? 'Uploading…' : 'Upload image'}
        </button>
        <ErrorBox error={upload.error} />
      </form>
      <ErrorBox error={media.error} />
      {media.isPending && <Loading />}
      <div className="cms-media-grid">
        {media.data?.map((image) => {
          const url = `/api/public/cms/media/${image.id}`;
          return (
            <article key={image.id}>
              <img src={url} alt={image.alt} loading="lazy" />
              <strong>{image.name}</strong>
              <small>
                {image.alt || 'No alternative text'} ·{' '}
                {Math.ceil(image.size / 1024)} KB
              </small>
              {onChoose ? (
                <button type="button" onClick={() => onChoose(url, image.alt)}>
                  Use image
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(url);
                      setCopied(image.id);
                    } catch {
                      setCopied(url);
                    }
                  }}
                >
                  {copied === image.id ? 'Copied' : 'Copy image URL'}
                </button>
              )}
            </article>
          );
        })}
      </div>
      {copied.startsWith('/') && <p>{copied}</p>}
    </>
  );
}
function SeoFields({
  value,
  onChange,
}: {
  value: CmsSeo;
  onChange: (v: CmsSeo) => void;
}) {
  const set = (key: keyof CmsSeo, v: string | boolean) =>
    onChange({ ...value, [key]: v });
  return (
    <div className="cms-seo-fields">
      <Field label="SEO title">
        <input
          value={value.title}
          maxLength={200}
          onChange={(e) => set('title', e.target.value)}
        />
      </Field>
      <small>
        {value.title.length} characters · Aim for a clear, concise title.
      </small>
      <Field label="Meta description">
        <textarea
          rows={3}
          value={value.description}
          maxLength={500}
          onChange={(e) => set('description', e.target.value)}
        />
      </Field>
      <Field label="Keywords (optional)">
        <input
          value={value.keywords}
          onChange={(e) => set('keywords', e.target.value)}
        />
      </Field>
      <ImageField
        label="Social sharing image"
        value={value.image}
        onChange={(v) => set('image', v)}
      />
      <Field label="Canonical URL (leave blank for automatic)">
        <input
          type="url"
          value={value.canonical}
          onChange={(e) => set('canonical', e.target.value)}
          placeholder="https://…"
        />
      </Field>
      <label className="cms-check">
        <input
          type="checkbox"
          checked={value.noindex}
          onChange={(e) => set('noindex', e.target.checked)}
        />
        Hide this page from search engines (noindex)
      </label>
      <details className="cms-seo-panel">
        <summary>Additional meta tags</summary>
        <p>
          Add verification tags, author information or other sharing metadata.
        </p>
        {(value.tags || []).map((tag, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: These inputs are fully controlled and tags are not reordered; names remain editable.
          <div className="cms-block-editor" key={index}>
            <Field label="Tag name">
              <input
                value={tag.name}
                placeholder="google-site-verification"
                onChange={(e) =>
                  onChange({
                    ...value,
                    tags: (value.tags || []).map((v, i) =>
                      i === index ? { ...v, name: e.target.value } : v,
                    ),
                  })
                }
              />
            </Field>
            <Field label="Content">
              <input
                value={tag.content}
                onChange={(e) =>
                  onChange({
                    ...value,
                    tags: (value.tags || []).map((v, i) =>
                      i === index ? { ...v, content: e.target.value } : v,
                    ),
                  })
                }
              />
            </Field>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  tags: value.tags?.filter((_, i) => i !== index),
                })
              }
            >
              Remove tag
            </button>
          </div>
        ))}
        <button
          type="button"
          disabled={(value.tags?.length || 0) >= 30}
          onClick={() =>
            onChange({
              ...value,
              tags: [...(value.tags || []), { name: '', content: '' }],
            })
          }
        >
          Add meta tag
        </button>
      </details>
      <div className="cms-search-preview">
        <small>Search preview</small>
        <strong>{value.title || 'Page title'}</strong>
        <span>{value.canonical || 'Your website URL'}</span>
        <p>{value.description || 'The page description will appear here.'}</p>
      </div>
    </div>
  );
}
const seoPaths = [
  '/',
  '/contact',
  '/help',
  '/knowledge',
  '/knowledge?view=faq',
  '/tickets/new',
  '/status',
  '/blog',
];
export function WebsiteEditor({
  value,
  onChange,
}: {
  value: WebsiteContent;
  onChange: (v: WebsiteContent) => void;
}) {
  const [group, setGroup] = useState('Home');
  const [search, setSearch] = useState('');
  const [path, setPath] = useState('/');
  const [newPath, setNewPath] = useState('');
  const fields = cmsFields.filter(
    (field) =>
      field.group === group &&
      `${field.label} ${field.key}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const groups = [...new Set(cmsFields.map((field) => field.group))];
  const setField = (field: CmsField, text: string) =>
    onChange(
      field.kind === 'heading'
        ? {
            ...value,
            headings: { ...value.headings, [field.key]: text as 'h1' },
          }
        : { ...value, values: { ...value.values, [field.key]: text } },
    );
  return (
    <>
      <div className="cms-section-tabs">
        {groups.map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={group === name}
            onClick={() => setGroup(name)}
          >
            {name}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={group === 'SEO'}
          onClick={() => setGroup('SEO')}
        >
          Page SEO
        </button>
      </div>
      {group === 'SEO' ? (
        <>
          <Field label="Page">
            <select value={path} onChange={(e) => setPath(e.target.value)}>
              {[...new Set([...seoPaths, ...Object.keys(value.seo)])].map(
                (p) => (
                  <option key={p}>{p}</option>
                ),
              )}
            </select>
          </Field>
          <div className="cms-actions">
            <input
              aria-label="Additional page path"
              placeholder="/articles/your-guide"
              value={newPath}
              onChange={(e) => setNewPath(e.target.value)}
            />
            <button
              type="button"
              onClick={() => {
                if (/^\/(?!internal|api)[a-zA-Z0-9/?=&_-]*$/.test(newPath)) {
                  onChange({
                    ...value,
                    seo: { ...value.seo, [newPath]: blankSeo },
                  });
                  setPath(newPath);
                  setNewPath('');
                }
              }}
            >
              Add page SEO
            </button>
          </div>
          <SeoFields
            value={value.seo[path] || blankSeo}
            onChange={(seo) =>
              onChange({ ...value, seo: { ...value.seo, [path]: seo } })
            }
          />
        </>
      ) : (
        <>
          <Field label="Find a content field">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by content or field name"
            />
          </Field>
          <div className="cms-field-list">
            {fields.map((field) => {
              const current =
                (field.kind === 'heading'
                  ? value.headings[field.key]
                  : value.values[field.key]) ?? field.value;
              return (
                <div className="cms-content-field" key={field.key}>
                  <small>
                    {field.kind === 'heading'
                      ? 'Heading level'
                      : field.kind === 'src'
                        ? 'Image'
                        : field.kind === 'text'
                          ? 'Content'
                          : 'Link or label'}
                  </small>
                  {field.kind === 'heading' ? (
                    <Field label={field.label}>
                      <select
                        value={current}
                        onChange={(e) => setField(field, e.target.value)}
                      >
                        {['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((h) => (
                          <option key={h}>{h}</option>
                        ))}
                      </select>
                    </Field>
                  ) : field.kind === 'src' ? (
                    <ImageField
                      label={field.label}
                      value={current}
                      onChange={(v) => setField(field, v)}
                    />
                  ) : (
                    <Field label={field.label}>
                      {field.kind === 'text' ? (
                        <textarea
                          rows={current.length > 140 ? 4 : 2}
                          value={current}
                          onChange={(e) => setField(field, e.target.value)}
                        />
                      ) : (
                        <input
                          value={current}
                          onChange={(e) => setField(field, e.target.value)}
                        />
                      )}
                    </Field>
                  )}
                  <button
                    type="button"
                    className="cms-reset"
                    onClick={() => {
                      const next = {
                        ...value,
                        values: { ...value.values },
                        headings: { ...value.headings },
                      };
                      delete next.values[field.key];
                      delete next.headings[field.key];
                      onChange(next);
                    }}
                  >
                    Reset to original
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
export function BlogEditor({
  value,
  onChange,
}: {
  value: BlogContent;
  onChange: (v: BlogContent) => void;
}) {
  const update = (key: keyof BlogContent, text: string) =>
    onChange({ ...value, [key]: text });
  const updateBlock = (index: number, patch: Partial<CmsBlock>) =>
    onChange({
      ...value,
      blocks: value.blocks.map((b, i) =>
        i === index ? { ...b, ...patch } : b,
      ),
    });
  const move = (index: number, direction: number) => {
    const blocks = [...value.blocks];
    [blocks[index], blocks[index + direction]] = [
      blocks[index + direction],
      blocks[index],
    ];
    onChange({ ...value, blocks });
  };
  return (
    <>
      <div className="cms-form-grid">
        <Field label="Title (H1)">
          <input
            value={value.title}
            maxLength={200}
            onChange={(e) => update('title', e.target.value)}
          />
        </Field>
        <Field label="URL slug">
          <input
            value={value.slug}
            onChange={(e) => update('slug', e.target.value)}
            placeholder="your-post-title"
          />
        </Field>
        <Field label="Language">
          <select
            value={value.locale}
            onChange={(e) => update('locale', e.target.value)}
          >
            <option value="en">English</option>
            <option value="am">Amharic</option>
          </select>
        </Field>
        <Field label="Author">
          <input
            value={value.author}
            onChange={(e) => update('author', e.target.value)}
          />
        </Field>
        <Field label="Category">
          <input
            value={value.category}
            onChange={(e) => update('category', e.target.value)}
          />
        </Field>
      </div>
      <Field label="Summary">
        <textarea
          value={value.summary}
          maxLength={500}
          onChange={(e) => update('summary', e.target.value)}
        />
      </Field>
      <ImageField
        label="Cover image"
        value={value.cover}
        onChange={(v) => update('cover', v)}
      />
      <Field label="Cover alternative text">
        <input
          value={value.coverAlt}
          onChange={(e) => update('coverAlt', e.target.value)}
        />
      </Field>
      <h2>Article content</h2>
      <p>
        Add paragraphs, headings, images, lists, quotes and links. Text is
        arranged in the order you want readers to see them.
      </p>
      {value.blocks.map((block, index) => (
        <section className="cms-block-editor" key={block.id}>
          <div className="cms-actions">
            <strong>
              {index + 1}. {block.type}
            </strong>
            <button
              type="button"
              disabled={index === 0}
              onClick={() => move(index, -1)}
              aria-label={`Move block ${index + 1} up`}
            >
              ↑
            </button>
            <button
              type="button"
              disabled={index === value.blocks.length - 1}
              onClick={() => move(index, 1)}
              aria-label={`Move block ${index + 1} down`}
            >
              ↓
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  blocks: value.blocks.filter((_, i) => i !== index),
                })
              }
            >
              Remove
            </button>
          </div>
          {block.type === 'heading' && (
            <Field label="Heading level">
              <select
                value={block.level}
                onChange={(e) =>
                  updateBlock(index, {
                    level: e.target.value as CmsBlock['level'],
                  })
                }
              >
                {['h2', 'h3', 'h4', 'h5', 'h6'].map((h) => (
                  <option key={h}>{h}</option>
                ))}
              </select>
            </Field>
          )}
          {block.type !== 'image' && (
            <Field
              label={
                block.type === 'list'
                  ? 'List items (one per line)'
                  : block.type === 'button'
                    ? 'Link label'
                    : 'Content'
              }
            >
              <textarea
                rows={block.type === 'paragraph' ? 6 : 3}
                value={block.text}
                onChange={(e) => updateBlock(index, { text: e.target.value })}
              />
            </Field>
          )}
          {block.type === 'image' ? (
            <>
              <ImageField
                label="Image"
                value={block.url}
                onChange={(url) => updateBlock(index, { url })}
              />
              <Field label="Alternative text">
                <input
                  value={block.alt}
                  onChange={(e) => updateBlock(index, { alt: e.target.value })}
                />
              </Field>
            </>
          ) : (
            block.type === 'button' && (
              <Field label="Destination">
                <input
                  value={block.url}
                  onChange={(e) => updateBlock(index, { url: e.target.value })}
                />
              </Field>
            )
          )}
        </section>
      ))}
      <div className="cms-actions">
        {['paragraph', 'heading', 'image', 'list', 'quote', 'button'].map(
          (type) => (
            <button
              type="button"
              key={type}
              disabled={value.blocks.length >= 150}
              onClick={() =>
                onChange({
                  ...value,
                  blocks: [
                    ...value.blocks,
                    {
                      id: crypto.randomUUID(),
                      type: type as CmsBlock['type'],
                      text: '',
                      url: '',
                      alt: '',
                      level: 'h2',
                    },
                  ],
                })
              }
            >
              + {type}
            </button>
          ),
        )}
      </div>
      <details className="cms-seo-panel">
        <summary>Search & sharing settings</summary>
        <SeoFields
          value={value.seo}
          onChange={(seo) => onChange({ ...value, seo })}
        />
      </details>
    </>
  );
}
function DocumentEditor({
  initial,
  onBack,
}: {
  initial: DocumentWithRevisions;
  onBack: () => void;
}) {
  const cache = useQueryClient();
  const [doc, setDoc] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState('');
  const [previewPage, setPreviewPage] = useState('/');
  const [revisions, setRevisions] = useState(initial.revisions || []);
  useBlocker({
    shouldBlockFn: () =>
      dirty && !window.confirm('Discard your unsaved changes?'),
    enableBeforeUnload: dirty,
  });
  const save = useMutation({
    mutationFn: async (action: 'save' | 'publish' | 'unpublish') => {
      const input = cmsSaveSchema.safeParse({
        kind: doc.kind,
        content: doc.draft,
        version: doc.version,
        action,
      });
      if (!input.success)
        throw new Error(
          input.error.issues
            .map((i) => `${i.path.join('.')}: ${i.message}`)
            .join('\n'),
        );
      return send<CmsDocument>(`/agent/cms/documents/${doc.id}`, input.data);
    },
    onSuccess: async (saved, action) => {
      setDoc(saved);
      setDirty(false);
      setMessage(
        action === 'publish'
          ? 'Published. The website now uses this version.'
          : action === 'unpublish'
            ? 'Post unpublished. It is no longer public.'
            : 'Draft saved. Public content is unchanged.',
      );
      cache.invalidateQueries({ queryKey: ['cms-documents'] });
      cache.invalidateQueries({ queryKey: ['cms', 'website'] });
      cache.invalidateQueries({ queryKey: ['blog'] });
      cache.invalidateQueries({ queryKey: ['blog-post'] });
      cache.invalidateQueries({ queryKey: ['cms-document', doc.id] });
      try {
        const fresh = await api<DocumentWithRevisions>(
          `/agent/cms/documents/${doc.id}`,
        );
        setRevisions(fresh.revisions || []);
      } catch {
        /* The saved version remains valid even when history cannot refresh. */
      }
    },
  });
  const restore = useMutation({
    mutationFn: (revision: number) =>
      api<WebsiteContent | BlogContent>(
        `/agent/cms/documents/${doc.id}/revisions/${revision}`,
      ),
    onSuccess: (content) => {
      setDoc({ ...doc, draft: content });
      setDirty(true);
      setMessage(
        'Revision loaded into your draft. Review and publish to restore it.',
      );
    },
  });
  const change = (draft: WebsiteContent | BlogContent) => {
    setDoc({ ...doc, draft });
    setDirty(true);
    setMessage('');
  };
  const leave = () => {
    if (!dirty || window.confirm('Discard your unsaved changes?')) onBack();
  };
  return (
    <>
      <fieldset
        className="cms-editor-fieldset"
        disabled={save.isPending || restore.isPending}
      >
        <div className="cms-editor-toolbar">
          <button type="button" onClick={leave}>
            ← All content
          </button>
          <span>
            {doc.published ? 'Live version available' : 'Draft'} · Version{' '}
            {doc.version}
            {dirty ? ' · Unsaved changes' : ''}
          </span>
          <div className="cms-actions">
            <button type="button" onClick={() => setPreview(!preview)}>
              {preview ? 'Edit content' : 'Preview draft'}
            </button>
            <button
              type="button"
              disabled={save.isPending}
              onClick={() => save.mutate('save')}
            >
              Save draft
            </button>
            <button
              type="button"
              className="cms-primary"
              disabled={save.isPending}
              onClick={() => save.mutate('publish')}
            >
              {save.isPending ? 'Saving…' : 'Publish'}
            </button>
            {doc.kind === 'blog' && doc.published && (
              <button
                type="button"
                disabled={save.isPending}
                onClick={() => save.mutate('unpublish')}
              >
                Unpublish
              </button>
            )}
          </div>
        </div>
        <ErrorBox error={save.error || restore.error} />
        {message && (
          <p className="cms-notice" role="status">
            {message}
          </p>
        )}
        {preview ? (
          <div className="cms-draft-preview">
            <p className="cms-notice">
              Draft preview — changes are not public until published.
            </p>
            {doc.kind === 'website' ? (
              <>
                <Field label="Preview page">
                  <select
                    value={previewPage}
                    onChange={(e) => setPreviewPage(e.target.value)}
                  >
                    <option value="/">Home, navigation & footer</option>
                    <option value="/contact">Contact</option>
                    <option value="/help">Help center</option>
                  </select>
                </Field>
                <WebsitePreview.Provider value={doc.draft as WebsiteContent}>
                  <div inert>
                    <SiteLayout previewPath={previewPage}>
                      {previewPage === '/contact' ? (
                        <ContactSales />
                      ) : previewPage === '/help' ? (
                        <Home />
                      ) : (
                        <MarketingHome />
                      )}
                    </SiteLayout>
                  </div>
                </WebsitePreview.Provider>
              </>
            ) : blogContentSchema.safeParse(doc.draft).success ? (
              <BlogPostView
                post={{
                  id: doc.id,
                  content: doc.draft as BlogContent,
                  published_at: new Date().toISOString(),
                }}
              />
            ) : (
              <ContentBlocks blocks={(doc.draft as BlogContent).blocks} />
            )}
          </div>
        ) : doc.kind === 'website' ? (
          <WebsiteEditor
            value={doc.draft as WebsiteContent}
            onChange={change}
          />
        ) : (
          <BlogEditor value={doc.draft as BlogContent} onChange={change} />
        )}
        {!!revisions.length && (
          <details className="cms-revisions">
            <summary>Revision history</summary>
            {revisions.map((revision) => (
              <div className="cms-actions" key={revision.id}>
                <span>
                  {revision.action} ·{' '}
                  {new Date(revision.created_at).toLocaleString()}
                </span>
                <button
                  type="button"
                  disabled={restore.isPending || save.isPending}
                  onClick={() => {
                    if (
                      !dirty ||
                      window.confirm(
                        'Replace unsaved changes with this revision?',
                      )
                    )
                      restore.mutate(revision.id);
                  }}
                >
                  Load into draft
                </button>
              </div>
            ))}
          </details>
        )}
      </fieldset>
    </>
  );
}
export function CmsAdmin() {
  const { actor } = useSession();
  const allowed =
    !!actor?.staffRole &&
    ['editor', 'manager', 'admin'].includes(actor.staffRole);
  const [tab, setTab] = useState<'website' | 'blog' | 'media'>('website');
  const [selected, setSelected] = useState<string | null>(null);
  const [fresh, setFresh] = useState<CmsDocument | null>(null);
  const documents = useQuery({
    queryKey: ['cms-documents'],
    queryFn: () => api<DocSummary[]>('/agent/cms/documents'),
    enabled: allowed,
  });
  const document = useQuery({
    queryKey: ['cms-document', selected],
    queryFn: () =>
      api<DocumentWithRevisions>(`/agent/cms/documents/${selected}`),
    enabled: allowed && !!selected && !fresh,
  });
  const create = (kind: 'website' | 'blog') => {
    const draft =
      kind === 'website'
        ? emptyWebsite
        : {
            slug: '',
            locale: 'en',
            title: '',
            summary: '',
            author: 'Addissystems',
            category: 'News',
            cover: '',
            coverAlt: '',
            blocks: [
              {
                id: crypto.randomUUID(),
                type: 'paragraph',
                text: '',
                url: '',
                alt: '',
                level: 'h2',
              },
            ],
            seo: blankSeo,
          };
    const next = {
      id: crypto.randomUUID(),
      kind,
      draft,
      version: 0,
      published: null,
      published_at: null,
      updated_at: new Date().toISOString(),
    } as CmsDocument;
    setFresh(next);
    setSelected(next.id);
  };
  const back = () => {
    setSelected(null);
    setFresh(null);
  };
  const initial = fresh || document.data;
  return (
    <Guard staff roles={['editor', 'manager', 'admin']}>
      <div className="cms-admin">
        <div className="cms-page-heading">
          <p className="eyebrow">WEBSITE WORKSPACE</p>
          <h1>
            {selected
              ? initial?.kind === 'blog'
                ? 'Edit blog post'
                : 'Edit website'
              : 'Content management'}
          </h1>
          <p>
            Manage website content, images, search visibility and your blog.
          </p>
        </div>
        {selected ? (
          <>
            {document.isPending && !fresh && <Loading />}
            <ErrorBox error={document.error} />
            {initial && (
              <DocumentEditor
                key={initial.id}
                initial={initial}
                onBack={back}
              />
            )}
          </>
        ) : (
          <>
            <div className="cms-section-tabs">
              {(['website', 'blog', 'media'] as const).map((name) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={tab === name}
                  onClick={() => setTab(name)}
                >
                  {name === 'website'
                    ? 'Website'
                    : name === 'blog'
                      ? 'Blog posts'
                      : 'Image library'}
                </button>
              ))}
            </div>
            {tab === 'media' ? (
              <MediaLibrary />
            ) : (
              <>
                <ErrorBox error={documents.error} />
                {documents.isPending && <Loading />}
                {tab === 'website' ? (
                  <div className="cms-overview-card">
                    <h2>Your website</h2>
                    <p>
                      Edit banners, copy, images, links, H1–H6 headings and page
                      metadata. Drafts stay private until you publish.
                    </p>
                    <button
                      type="button"
                      className="cms-primary"
                      disabled={!documents.data}
                      onClick={() => {
                        const site = documents.data?.find(
                          (d) => d.kind === 'website',
                        );
                        if (site) {
                          setFresh(null);
                          setSelected(site.id);
                        } else create('website');
                      }}
                    >
                      Edit website
                    </button>
                    <p>
                      Help articles and FAQ answers remain in{' '}
                      <a href="/internal/knowledge">Knowledge base</a>.
                      Operational status remains in{' '}
                      <a href="/internal/status">Status & incidents</a>.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="cms-actions">
                      <h2>Blog posts</h2>
                      <button
                        type="button"
                        className="cms-primary"
                        onClick={() => create('blog')}
                      >
                        New blog post
                      </button>
                      <a href="/blog" target="_blank" rel="noreferrer">
                        View public blog ↗
                      </a>
                    </div>
                    <div className="cms-document-list">
                      {documents.data
                        ?.filter((d) => d.kind === 'blog')
                        .map((d) => (
                          <button
                            type="button"
                            key={d.id}
                            onClick={() => {
                              setFresh(null);
                              setSelected(d.id);
                            }}
                          >
                            <strong>{d.title || 'Untitled post'}</strong>
                            <span>
                              /{d.slug} · {d.locale?.toUpperCase()} ·{' '}
                              {d.live ? 'Live' : 'Draft'}
                            </span>
                            <small>
                              Updated{' '}
                              {new Date(d.updated_at).toLocaleDateString()}
                            </small>
                          </button>
                        ))}
                    </div>
                    {documents.data &&
                      !documents.data.some((d) => d.kind === 'blog') && (
                        <p>
                          No posts yet. Create your first article to get
                          started.
                        </p>
                      )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </Guard>
  );
}
