-- FAQ classification is edited as a draft; public FAQ reads use published_content.
ALTER TABLE support.articles ADD COLUMN is_faq boolean NOT NULL DEFAULT false;
CREATE INDEX article_published_faq ON support.articles(locale,published_at DESC,id)
  WHERE published_content->>'isFaq' = 'true' AND state <> 'archived';
