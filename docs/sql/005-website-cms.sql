-- Website drafts and blog drafts are separate from public snapshots.
CREATE TABLE support.cms_documents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kind text NOT NULL CHECK (kind IN ('website','blog')),
 draft jsonb NOT NULL, published jsonb,
 version integer NOT NULL DEFAULT 0,
 author_id uuid NOT NULL, published_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX cms_one_website ON support.cms_documents(kind) WHERE kind='website';
CREATE UNIQUE INDEX cms_blog_draft_slug ON support.cms_documents((draft->>'slug'),(draft->>'locale')) WHERE kind='blog';
CREATE UNIQUE INDEX cms_blog_public_slug ON support.cms_documents((published->>'slug'),(published->>'locale')) WHERE kind='blog' AND published IS NOT NULL;
CREATE TABLE support.cms_revisions (
 id bigserial PRIMARY KEY, document_id uuid NOT NULL REFERENCES support.cms_documents(id),
 content jsonb NOT NULL, action text NOT NULL, author_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cms_revision_document ON support.cms_revisions(document_id,id DESC);
CREATE TABLE support.cms_media (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
 mime text NOT NULL CHECK (mime IN ('image/png','image/jpeg','image/webp','image/gif')),
 bytes bytea NOT NULL CHECK (octet_length(bytes) BETWEEN 12 AND 5242880),
 alt text NOT NULL DEFAULT '', author_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
