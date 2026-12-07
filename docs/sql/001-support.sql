CREATE SCHEMA IF NOT EXISTS support;
CREATE TABLE support.staff_members (
  user_id uuid NOT NULL, tenant_id varchar(30) NOT NULL,
  full_name text NOT NULL, email text, role text NOT NULL CHECK (role IN ('agent','manager','editor','admin')),
  active boolean NOT NULL DEFAULT true, available_until timestamptz,
  PRIMARY KEY (user_id, tenant_id)
);
CREATE FUNCTION support.is_staff() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, support AS $$
 SELECT COALESCE(current_setting('support.staff_mode',true),'') = 'true' AND EXISTS (
 SELECT 1 FROM support.staff_members WHERE user_id::text = current_setting('support.actor',true)
 AND tenant_id = current_setting('support.tenant',true) AND active AND role IN ('agent','manager','admin'));
$$;
CREATE FUNCTION support.is_worker() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT COALESCE(current_setting('support.worker',true),'') = 'true'; $$;
CREATE TABLE support.settings (id boolean PRIMARY KEY DEFAULT true CHECK (id), value jsonb NOT NULL, version int NOT NULL DEFAULT 0);
INSERT INTO support.settings(value) VALUES ('{"timezone":"Africa/Addis_Ababa","workdays":[1,2,3,4,5],"startHour":8,"endHour":17,"holidays":[],"firstResponseMinutes":{"low":480,"normal":240,"high":60,"urgent":30},"resolutionMinutes":{"low":2400,"normal":1440,"high":480,"urgent":240},"autoCloseDays":7}');
CREATE TABLE support.categories (slug text PRIMARY KEY, name text NOT NULL, description text NOT NULL DEFAULT '', icon text NOT NULL DEFAULT 'book');
INSERT INTO support.categories VALUES
 ('getting-started','Getting started','Set up your workspace and get moving.','rocket'),
 ('invoices','Invoices & receipts','Help with your everyday documents.','file'),
 ('payments','Payments & withholding','Understand payments and receipts.','wallet'),
 ('account','Account & access','Your team, permissions, and account.','users'),
 ('integrations','Integrations & API','Connect Hex with your tools.','plug'),
 ('troubleshooting','Troubleshooting','Find a way past the roadblock.','shield');
CREATE SEQUENCE support.ticket_reference_seq;
CREATE TABLE support.tickets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 reference text UNIQUE NOT NULL DEFAULT ('HEX-' || to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC','YYYY') || '-' || lpad(nextval('support.ticket_reference_seq')::text,8,'0')),
 tenant_id varchar(30) NOT NULL, requester_id uuid NOT NULL, requester_name text NOT NULL, requester_email text,
 subject text NOT NULL, category text NOT NULL REFERENCES support.categories(slug),
 priority text NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','waiting_customer','waiting_internal','resolved','closed')),
 affected_reference text NOT NULL DEFAULT '', assignee_id uuid, assignee_tenant varchar(30),
 first_response_at timestamptz, resolved_at timestamptz, first_response_due timestamptz NOT NULL, resolution_due timestamptz NOT NULL,
 paused_at timestamptz, version int NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(assignee_id,assignee_tenant) REFERENCES support.staff_members(user_id,tenant_id)
);
CREATE INDEX tickets_queue ON support.tickets(status,priority,updated_at DESC);
CREATE INDEX tickets_requester ON support.tickets(tenant_id,requester_id,updated_at DESC);
CREATE TABLE support.ticket_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ticket_id uuid NOT NULL REFERENCES support.tickets(id),
 author_id uuid NOT NULL, author_name text NOT NULL, internal boolean NOT NULL DEFAULT false,
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 20000), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ticket_messages_thread ON support.ticket_messages(ticket_id,created_at,id);
CREATE TABLE support.ticket_events (
 id bigserial PRIMARY KEY, ticket_id uuid NOT NULL REFERENCES support.tickets(id), actor_id uuid,
 actor_name text NOT NULL, kind text NOT NULL, data jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE support.articles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text NOT NULL, locale text NOT NULL DEFAULT 'en' CHECK(locale IN ('en','am')),
 title text NOT NULL, summary text NOT NULL, category text NOT NULL REFERENCES support.categories(slug), body text NOT NULL,
 video_url text NOT NULL DEFAULT '', state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','published','archived')),
 published_content jsonb, version int NOT NULL DEFAULT 0, author_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), published_at timestamptz,
 UNIQUE(slug,locale)
);
CREATE INDEX article_search ON support.articles USING gin(to_tsvector('simple',COALESCE(published_content->>'title','') || ' ' || COALESCE(published_content->>'summary','') || ' ' || COALESCE(published_content->>'body','')));
CREATE TABLE support.article_revisions (id bigserial PRIMARY KEY, article_id uuid NOT NULL REFERENCES support.articles(id), author_id uuid NOT NULL, content jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE support.article_feedback (article_id uuid NOT NULL REFERENCES support.articles(id), visitor_hash text NOT NULL, helpful boolean NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(article_id,visitor_hash));
CREATE TABLE support.conversations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id varchar(30) NOT NULL, requester_id uuid NOT NULL, requester_name text NOT NULL,
 state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','active','closed','converted')),
 assignee_id uuid, assignee_tenant varchar(30), ticket_id uuid REFERENCES support.tickets(id),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(assignee_id,assignee_tenant) REFERENCES support.staff_members(user_id,tenant_id)
);
CREATE UNIQUE INDEX one_open_conversation ON support.conversations(tenant_id,requester_id) WHERE state IN ('queued','active');
CREATE TABLE support.conversation_messages (id bigserial PRIMARY KEY, conversation_id uuid NOT NULL REFERENCES support.conversations(id), author_id uuid NOT NULL, author_name text NOT NULL, body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX conversation_thread ON support.conversation_messages(conversation_id,id);
CREATE TABLE support.attachments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id varchar(30) NOT NULL, owner_id uuid NOT NULL,
 filename text NOT NULL, content_type text NOT NULL, size int NOT NULL CHECK(size > 0 AND size <= 10485760), storage_key text UNIQUE NOT NULL,
 state text NOT NULL DEFAULT 'uploading' CHECK(state IN ('uploading','pending_scan','clean','rejected')),
 ticket_id uuid REFERENCES support.tickets(id), message_id uuid REFERENCES support.ticket_messages(id), article_id uuid REFERENCES support.articles(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE support.service_components (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text UNIQUE NOT NULL, description text NOT NULL DEFAULT '', active boolean NOT NULL DEFAULT true);
INSERT INTO support.service_components(name) VALUES ('Hex dashboard'),('Invoice registration'),('Receipts & documents'),('API & integrations');
CREATE TABLE support.health_samples (id uuid PRIMARY KEY, component_id uuid NOT NULL REFERENCES support.service_components(id), status text NOT NULL CHECK(status IN ('operational','degraded','outage')), observed_at timestamptz NOT NULL, latency_ms int);
CREATE INDEX health_history ON support.health_samples(component_id,observed_at DESC);
CREATE TABLE support.incidents (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, severity text NOT NULL CHECK(severity IN ('minor','major','maintenance')), state text NOT NULL, starts_at timestamptz, ends_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE support.incident_components (incident_id uuid NOT NULL REFERENCES support.incidents(id), component_id uuid NOT NULL REFERENCES support.service_components(id), PRIMARY KEY(incident_id,component_id));
CREATE TABLE support.incident_updates (id bigserial PRIMARY KEY, incident_id uuid NOT NULL REFERENCES support.incidents(id), author_id uuid NOT NULL, state text NOT NULL, body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE support.notification_outbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kind text NOT NULL, payload jsonb NOT NULL,
 attempts int NOT NULL DEFAULT 0, available_at timestamptz NOT NULL DEFAULT now(), locked_until timestamptz,
 lease_id uuid, sent_at timestamptz, failed_at timestamptz, last_error text, provider_id text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notification_pending ON support.notification_outbox(available_at) WHERE sent_at IS NULL AND failed_at IS NULL;
CREATE TABLE support.audit_events (id bigserial PRIMARY KEY, actor_id uuid, tenant_id text, action text NOT NULL, entity_id text, data jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE support.idempotency (actor_id uuid NOT NULL, tenant_id varchar(30) NOT NULL, key text NOT NULL, request_hash text NOT NULL, resource_id uuid NOT NULL REFERENCES support.tickets(id), created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(actor_id,tenant_id,key));
CREATE TABLE support.rate_limits (key text PRIMARY KEY, count int NOT NULL, expires_at timestamptz NOT NULL);
CREATE TABLE support.sla_breaches (ticket_id uuid NOT NULL REFERENCES support.tickets(id), kind text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(ticket_id,kind));

ALTER TABLE support.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support.tickets FORCE ROW LEVEL SECURITY;
CREATE POLICY ticket_scope ON support.tickets USING (support.is_worker() OR support.is_staff() OR (tenant_id = current_setting('support.tenant',true) AND requester_id::text = current_setting('support.actor',true))) WITH CHECK (support.is_worker() OR support.is_staff() OR (tenant_id = current_setting('support.tenant',true) AND requester_id::text = current_setting('support.actor',true)));
ALTER TABLE support.ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE support.ticket_messages FORCE ROW LEVEL SECURITY;
CREATE POLICY message_scope ON support.ticket_messages USING ((NOT internal OR support.is_staff() OR support.is_worker()) AND EXISTS(SELECT 1 FROM support.tickets t WHERE t.id=ticket_id)) WITH CHECK ((NOT internal OR support.is_staff() OR support.is_worker()) AND EXISTS(SELECT 1 FROM support.tickets t WHERE t.id=ticket_id));
ALTER TABLE support.ticket_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE support.ticket_events FORCE ROW LEVEL SECURITY;
CREATE POLICY event_scope ON support.ticket_events USING (EXISTS(SELECT 1 FROM support.tickets t WHERE t.id=ticket_id));
ALTER TABLE support.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE support.conversations FORCE ROW LEVEL SECURITY;
CREATE POLICY conversation_scope ON support.conversations USING (support.is_worker() OR support.is_staff() OR (tenant_id=current_setting('support.tenant',true) AND requester_id::text=current_setting('support.actor',true)));
ALTER TABLE support.conversation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE support.conversation_messages FORCE ROW LEVEL SECURITY;
CREATE POLICY conversation_message_scope ON support.conversation_messages USING (EXISTS(SELECT 1 FROM support.conversations c WHERE c.id=conversation_id));
ALTER TABLE support.attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE support.attachments FORCE ROW LEVEL SECURITY;
CREATE POLICY attachment_scope ON support.attachments USING (support.is_worker() OR support.is_staff() OR (owner_id::text=current_setting('support.actor',true) AND tenant_id=current_setting('support.tenant',true)) OR EXISTS(SELECT 1 FROM support.ticket_messages m WHERE m.id=message_id));
