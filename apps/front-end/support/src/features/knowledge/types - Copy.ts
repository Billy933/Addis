export type Category = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  articles: number;
};

export type ArticleSummary = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  locale: string;
  is_faq: boolean;
  published_at: string;
};

export type ArticleContent = {
  title: string;
  summary: string;
  body: string;
  category: string;
  videoUrl?: string;
  isFaq?: boolean;
};

export type ArticleEdit = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  locale: string;
  body: string;
  video_url: string;
  state: string;
  is_faq: boolean;
  version: number;
  revisions: {
    id: number;
    created_at: string;
    content: { title: string; body: string; summary: string };
  }[];
};
