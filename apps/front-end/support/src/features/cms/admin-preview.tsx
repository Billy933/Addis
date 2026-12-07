import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { BlogContent } from '@hex-support/contracts';
import { createQueryClient } from '../../lib/api-client';
import { BlogEditor, MediaLibrary, WebsiteEditor } from './cms-admin';
import { CmsDemoMode, emptyWebsite, WebsitePreview } from './website-content';
import './cms.css';

function AdminPreview() {
  const [tab, setTab] = useState('website');
  const [website, setWebsite] = useState(emptyWebsite);
  const [notice, setNotice] = useState('');
  const [blog, setBlog] = useState<BlogContent>({
    slug: 'your-first-blog-post',
    locale: 'en',
    title: 'Your first blog post',
    summary: 'Write news, updates and helpful guidance for your customers.',
    author: 'Addissystems',
    category: 'News',
    cover: '',
    coverAlt: '',
    blocks: [
      {
        id: 'first-paragraph',
        type: 'paragraph',
        text: 'Start writing your article here.',
        url: '',
        alt: '',
        level: 'h2',
      },
    ],
    seo: {
      title: '',
      description: '',
      keywords: '',
      image: '',
      canonical: '',
      noindex: false,
    },
  });
  return (
    <CmsDemoMode.Provider value={true}>
      <WebsitePreview.Provider value={website}>
        <div
          style={{
            fontFamily: 'Segoe UI, sans-serif',
            color: '#152b47',
            maxWidth: 1150,
            margin: '0 auto',
            padding: '28px 20px',
          }}
          className="cms-admin"
        >
          <p className="cms-notice">
            Admin preview · No database or sign-in required. Changes here are
            temporary.
          </p>
          <div className="cms-page-heading">
            <p className="eyebrow">ADDISSYSTEMS WORKSPACE</p>
            <h1>Content management</h1>
            <p>
              Manage website content, images, search visibility and your blog.
            </p>
          </div>
          <div className="cms-editor-toolbar">
            <div className="cms-actions">
              {[
                ['website', 'Website'],
                ['blog', 'Blog posts'],
                ['media', 'Image library'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={tab === key}
                  onClick={() => {
                    setTab(key);
                    setNotice('');
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="cms-actions">
              <button
                type="button"
                onClick={() =>
                  setNotice(
                    'Preview only: your changes remain in this tab until you refresh.',
                  )
                }
              >
                Save draft
              </button>
              <button
                className="cms-primary"
                type="button"
                onClick={() =>
                  setNotice(
                    'Publishing requires the connected CMS. This preview does not change the public website.',
                  )
                }
              >
                Publish
              </button>
            </div>
          </div>
          {notice && (
            <p role="status" className="cms-notice">
              {notice}
            </p>
          )}
          {tab === 'website' ? (
            <WebsiteEditor value={website} onChange={setWebsite} />
          ) : tab === 'blog' ? (
            <BlogEditor value={blog} onChange={setBlog} />
          ) : (
            <MediaLibrary />
          )}
        </div>
      </WebsitePreview.Provider>
    </CmsDemoMode.Provider>
  );
}
const root = document.getElementById('root');
if (import.meta.env.DEV && root)
  createRoot(root).render(
    <QueryClientProvider client={createQueryClient()}>
      <AdminPreview />
    </QueryClientProvider>,
  );
