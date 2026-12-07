-- Fresh-database IAM bootstrap derived from Hex docs/mor.sql. Never run against an existing iam schema.
--
-- Name: iam; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA iam;


--
-- Name: current_tenant_id(); Type: FUNCTION; Schema: iam; Owner: -
--

CREATE FUNCTION iam.current_tenant_id() RETURNS character varying
    LANGUAGE sql STABLE
    AS $$
  SELECT NULLIF(current_setting('hex.current_tenant', true), '')::varchar(30);
$$;


--
-- Name: normalize_domain(); Type: FUNCTION; Schema: iam; Owner: -
--

CREATE FUNCTION iam.normalize_domain() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.domain IS NOT NULL THEN
    NEW.domain := lower(NEW.domain);
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: iam; Owner: -
--

CREATE FUNCTION iam.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF (NEW IS DISTINCT FROM OLD) THEN
    NEW.updated_at := CURRENT_TIMESTAMP;
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: access_token_scopes; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.access_token_scopes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id character varying(30) NOT NULL,
    access_token_id uuid NOT NULL,
    scope_id uuid NOT NULL
);

ALTER TABLE ONLY iam.access_token_scopes FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE access_token_scopes; Type: COMMENT; Schema: iam; Owner: -
--

COMMENT ON TABLE iam.access_token_scopes IS 'Scopes granted to a given access token.';


--
-- Name: access_tokens; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.access_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id character varying(30) NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    name text NOT NULL,
    description text,
    expires_at timestamp with time zone,
    last_used_at timestamp with time zone,
    last_used_ips jsonb DEFAULT '[]'::jsonb NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    secret_hash text NOT NULL,
    meta jsonb,
    CONSTRAINT access_tokens_expires_after_created_check CHECK (((expires_at IS NULL) OR (expires_at > created_at))),
    CONSTRAINT access_tokens_status_check CHECK ((status = ANY (ARRAY['active'::text, 'revoked'::text])))
);

ALTER TABLE ONLY iam.access_tokens FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE access_tokens; Type: COMMENT; Schema: iam; Owner: -
--

COMMENT ON TABLE iam.access_tokens IS 'User-owned API access tokens; use secret_hash for verification, not plaintext.';


--
-- Name: COLUMN access_tokens.last_used_ips; Type: COMMENT; Schema: iam; Owner: -
--

COMMENT ON COLUMN iam.access_tokens.last_used_ips IS 'JSON array of recent client IP addresses (or structured objects), for auditing.';


--
-- Name: COLUMN access_tokens.status; Type: COMMENT; Schema: iam; Owner: -
--

COMMENT ON COLUMN iam.access_tokens.status IS 'active: may be used; revoked: rejected at validation.';


--
-- Name: account_changes; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.account_changes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id character varying(30) NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    change_type text NOT NULL,
    old_email character varying,
    new_email character varying,
    old_phone text,
    new_phone text,
    status character varying NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    confirmed_at timestamp with time zone,
    cancelled_at timestamp with time zone,
    reason text,
    CONSTRAINT account_changes_change_type_check CHECK ((((change_type = 'EMAIL'::text) AND (old_email IS NOT NULL) AND (new_email IS NOT NULL) AND (old_phone IS NULL) AND (new_phone IS NULL)) OR ((change_type = 'PHONE'::text) AND (old_phone IS NOT NULL) AND (new_phone IS NOT NULL) AND (old_email IS NULL) AND (new_email IS NULL)))),
    CONSTRAINT account_changes_expires_after_created_check CHECK ((expires_at > created_at)),
    CONSTRAINT account_changes_status_check CHECK (((status)::text = ANY (ARRAY[('PENDING'::character varying)::text, ('APPLIED'::character varying)::text, ('CANCELLED'::character varying)::text, ('EXPIRED'::character varying)::text])))
);

ALTER TABLE ONLY iam.account_changes FORCE ROW LEVEL SECURITY;


--
-- Name: accounts; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id character varying(30) NOT NULL,
    user_id uuid NOT NULL,
    provider text NOT NULL,
    provider_account_id text NOT NULL,
    password text,
    password_last_changed_at timestamp with time zone,
    id_token text,
    access_token text,
    access_token_expires_at timestamp with time zone,
    refresh_token text,
    refresh_token_expires_at timestamp with time zone,
    scope text,
    expires_at timestamp with time zone,
    meta jsonb
);

ALTER TABLE ONLY iam.accounts FORCE ROW LEVEL SECURITY;


--
-- Name: domains; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.domains (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id character varying(30) NOT NULL,
    domain text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    meta jsonb,
    is_primary boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    app text,
    CONSTRAINT domains_domain_format_check CHECK ((domain ~ '^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+$'::text)),
    CONSTRAINT domains_status_check CHECK ((status = ANY (ARRAY['PENDING'::text, 'ACTIVE'::text, 'DISABLED'::text, 'DELETED'::text])))
);

ALTER TABLE ONLY iam.domains FORCE ROW LEVEL SECURITY;


--
-- Name: features; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.features (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id character varying(30) NOT NULL,
    feature_code text NOT NULL,
    is_enabled boolean DEFAULT true NOT NULL,
    is_overridden_by_admin boolean DEFAULT false NOT NULL,
    is_overridden_by_tenant boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    meta jsonb
);

ALTER TABLE ONLY iam.features FORCE ROW LEVEL SECURITY;


--
-- Name: permissions; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.permissions (
    id text NOT NULL,
    description jsonb NOT NULL,
    activity text NOT NULL,
    application text NOT NULL,
    feature text NOT NULL
);


--
-- Name: role_permissions; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.role_permissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id character varying(30) NOT NULL,
    permission_id text NOT NULL,
    role_id uuid NOT NULL
);

ALTER TABLE ONLY iam.role_permissions FORCE ROW LEVEL SECURITY;


--
-- Name: roles; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.roles (
    tenant_id character varying(30) NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    name jsonb NOT NULL,
    description jsonb NOT NULL,
    code text NOT NULL,
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    is_system boolean DEFAULT false NOT NULL,
    is_editable boolean DEFAULT true NOT NULL,
    is_deletable boolean DEFAULT true NOT NULL
);

ALTER TABLE ONLY iam.roles FORCE ROW LEVEL SECURITY;


--
-- Name: scopes; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.scopes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id character varying(30) NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    description text,
    meta jsonb
);

ALTER TABLE ONLY iam.scopes FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE scopes; Type: COMMENT; Schema: iam; Owner: -
--

COMMENT ON TABLE iam.scopes IS 'Catalog of API permission scopes; referenced by access_token_scopes.';


--
-- Name: COLUMN scopes.code; Type: COMMENT; Schema: iam; Owner: -
--

COMMENT ON COLUMN iam.scopes.code IS 'Stable machine-readable identifier (e.g. jobs.read).';


--
-- Name: sessions; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id character varying(30) NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    user_id uuid NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    user_agent text,
    ip inet,
    meta jsonb,
    token text NOT NULL,
    rotated_at timestamp(0) with time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT sessions_expires_after_created_check CHECK ((expires_at > created_at))
)
WITH (autovacuum_vacuum_scale_factor='0.01', autovacuum_analyze_scale_factor='0.005');

ALTER TABLE ONLY iam.sessions FORCE ROW LEVEL SECURITY;


--
-- Name: tenants; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.tenants (
    id character varying(30) NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    name jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    description jsonb,
    theme jsonb,
    supported_languages jsonb,
    default_language text,
    supported_currency jsonb,
    default_currency text,
    timezone text,
    locale jsonb,
    settings jsonb,
    seo jsonb,
    calendar character varying(10) DEFAULT 'ET'::character varying NOT NULL
);


--
-- Name: user_roles; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id character varying(30) NOT NULL,
    user_id uuid NOT NULL,
    role_id uuid NOT NULL
);

ALTER TABLE ONLY iam.user_roles FORCE ROW LEVEL SECURITY;


--
-- Name: users; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id character varying(30) NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    full_name text NOT NULL,
    image text,
    phone text,
    email text,
    handle text NOT NULL,
    email_verified boolean DEFAULT false NOT NULL,
    phone_verified boolean DEFAULT false NOT NULL,
    banned_until timestamp with time zone,
    last_sign_in_at timestamp with time zone,
    login_attempt smallint DEFAULT 0 NOT NULL,
    user_type text[] DEFAULT ARRAY[]::text[] NOT NULL,
    normalized_email text,
    meta jsonb,
    CONSTRAINT users_contact_required_check CHECK (((email IS NOT NULL) OR (phone IS NOT NULL))),
    CONSTRAINT users_login_attempt_nonnegative_check CHECK ((login_attempt >= 0)),
    CONSTRAINT users_user_type_check CHECK ((user_type <@ ARRAY['admin'::text, 'user'::text]))
);

ALTER TABLE ONLY iam.users FORCE ROW LEVEL SECURITY;


--
-- Name: verifications; Type: TABLE; Schema: iam; Owner: -
--

CREATE TABLE iam.verifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id character varying(30) NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    user_id uuid NOT NULL,
    code text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    type text,
    attempt smallint DEFAULT 0,
    "to" text,
    CONSTRAINT verifications_attempt_nonnegative_check CHECK ((attempt >= 0)),
    CONSTRAINT verifications_expires_after_created_check CHECK ((expires_at > created_at))
)
WITH (autovacuum_vacuum_scale_factor='0.02', autovacuum_analyze_scale_factor='0.01');

ALTER TABLE ONLY iam.verifications FORCE ROW LEVEL SECURITY;


--
-- Name: access_token_scopes access_token_scopes_access_token_scope_key; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.access_token_scopes
    ADD CONSTRAINT access_token_scopes_access_token_scope_key UNIQUE (access_token_id, scope_id);


--
-- Name: access_token_scopes access_token_scopes_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.access_token_scopes
    ADD CONSTRAINT access_token_scopes_pkey PRIMARY KEY (id);


--
-- Name: access_tokens access_tokens_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.access_tokens
    ADD CONSTRAINT access_tokens_pkey PRIMARY KEY (id);


--
-- Name: access_tokens access_tokens_tenant_id_id_key; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.access_tokens
    ADD CONSTRAINT access_tokens_tenant_id_id_key UNIQUE (tenant_id, id);


--
-- Name: account_changes account_changes_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.account_changes
    ADD CONSTRAINT account_changes_pkey PRIMARY KEY (id);


--
-- Name: accounts accounts_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);


--
-- Name: accounts accounts_tenant_provider_account_unique; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.accounts
    ADD CONSTRAINT accounts_tenant_provider_account_unique UNIQUE (tenant_id, provider, provider_account_id);


--
-- Name: domains domains_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.domains
    ADD CONSTRAINT domains_pkey PRIMARY KEY (id);


--
-- Name: features features_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.features
    ADD CONSTRAINT features_pkey PRIMARY KEY (id);


--
-- Name: features features_tenant_id_feature_code_key; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.features
    ADD CONSTRAINT features_tenant_id_feature_code_key UNIQUE (tenant_id, feature_code);


--
-- Name: permissions permissions_activity_application_feature_key; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.permissions
    ADD CONSTRAINT permissions_activity_application_feature_key UNIQUE (activity, application, feature);


--
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (id);


--
-- Name: role_permissions role_permissions_tenant_role_permission_unique; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.role_permissions
    ADD CONSTRAINT role_permissions_tenant_role_permission_unique UNIQUE (tenant_id, role_id, permission_id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: roles roles_tenant_code_unique; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.roles
    ADD CONSTRAINT roles_tenant_code_unique UNIQUE (tenant_id, code);


--
-- Name: roles roles_tenant_id_unique; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.roles
    ADD CONSTRAINT roles_tenant_id_unique UNIQUE (tenant_id, id);


--
-- Name: scopes scopes_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.scopes
    ADD CONSTRAINT scopes_pkey PRIMARY KEY (id);


--
-- Name: scopes scopes_tenant_code_key; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.scopes
    ADD CONSTRAINT scopes_tenant_code_key UNIQUE (tenant_id, code);


--
-- Name: scopes scopes_tenant_id_id_key; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.scopes
    ADD CONSTRAINT scopes_tenant_id_id_key UNIQUE (tenant_id, id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_token_key; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.sessions
    ADD CONSTRAINT sessions_token_key UNIQUE (token);


--
-- Name: tenants tenants_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.tenants
    ADD CONSTRAINT tenants_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_tenant_user_role_unique; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.user_roles
    ADD CONSTRAINT user_roles_tenant_user_role_unique UNIQUE (tenant_id, user_id, role_id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_tenant_phone_key; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.users
    ADD CONSTRAINT users_tenant_phone_key UNIQUE (tenant_id, phone);


--
-- Name: verifications verifications_pkey; Type: CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.verifications
    ADD CONSTRAINT verifications_pkey PRIMARY KEY (id);


--
-- Name: access_token_scopes_scope_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX access_token_scopes_scope_idx ON iam.access_token_scopes USING btree (scope_id);


--
-- Name: access_token_scopes_tenant_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX access_token_scopes_tenant_idx ON iam.access_token_scopes USING btree (tenant_id);


--
-- Name: access_token_scopes_token_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX access_token_scopes_token_idx ON iam.access_token_scopes USING btree (access_token_id);


--
-- Name: access_tokens_status_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX access_tokens_status_idx ON iam.access_tokens USING btree (status) WHERE (status = 'active'::text);


--
-- Name: access_tokens_tenant_user_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX access_tokens_tenant_user_idx ON iam.access_tokens USING btree (tenant_id, user_id);


--
-- Name: account_changes_expires_at_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX account_changes_expires_at_idx ON iam.account_changes USING btree (expires_at);


--
-- Name: account_changes_tenant_user_status_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX account_changes_tenant_user_status_idx ON iam.account_changes USING btree (tenant_id, user_id, status);


--
-- Name: domains_active_per_tenant_app_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE UNIQUE INDEX domains_active_per_tenant_app_idx ON iam.domains USING btree (tenant_id, app) WHERE (status = 'ACTIVE'::text);


--
-- Name: domains_domain_tenant_app_unique_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE UNIQUE INDEX domains_domain_tenant_app_unique_idx ON iam.domains USING btree (lower(domain), tenant_id, COALESCE(app, ''::text)) WHERE (app IS NOT NULL);


--
-- Name: domains_tenant_status_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX domains_tenant_status_idx ON iam.domains USING btree (tenant_id, status);


--
-- Name: features_feature_code_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX features_feature_code_idx ON iam.features USING btree (feature_code);


--
-- Name: features_tenant_id_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX features_tenant_id_idx ON iam.features USING btree (tenant_id);


--
-- Name: idx_account_changes_expired; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_account_changes_expired ON iam.account_changes USING btree (expires_at, status) WHERE ((status)::text = 'pending'::text);


--
-- Name: idx_accounts_provider_lookup; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_accounts_provider_lookup ON iam.accounts USING btree (tenant_id, provider, provider_account_id);


--
-- Name: idx_accounts_user_id; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_accounts_user_id ON iam.accounts USING btree (tenant_id, user_id);


--
-- Name: idx_domains_tenant_domain_status; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_domains_tenant_domain_status ON iam.domains USING btree (tenant_id, domain, status);


--
-- Name: idx_role_permissions_permission_id; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_role_permissions_permission_id ON iam.role_permissions USING btree (tenant_id, permission_id);


--
-- Name: idx_user_roles_tenant_user; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_user_roles_tenant_user ON iam.user_roles USING btree (tenant_id, user_id);


--
-- Name: idx_users_auth_lookup; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_users_auth_lookup ON iam.users USING btree (tenant_id, email, id, email_verified, banned_until) WHERE (email IS NOT NULL);


--
-- Name: idx_users_candidate_email_lower; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_users_candidate_email_lower ON iam.users USING btree (tenant_id, lower(email)) WHERE ((user_type @> ARRAY['candidate'::text]) AND (email IS NOT NULL));


--
-- Name: idx_users_candidate_normalized_email; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_users_candidate_normalized_email ON iam.users USING btree (tenant_id, normalized_email) WHERE ((user_type @> ARRAY['candidate'::text]) AND (normalized_email IS NOT NULL));


--
-- Name: idx_users_candidate_tenant_created; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_users_candidate_tenant_created ON iam.users USING btree (tenant_id, created_at) WHERE (user_type @> ARRAY['candidate'::text]);


--
-- Name: idx_users_email_lookup; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_users_email_lookup ON iam.users USING btree (tenant_id, email) WHERE (email IS NOT NULL);


--
-- Name: idx_users_handle_lookup; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_users_handle_lookup ON iam.users USING btree (tenant_id, handle);


--
-- Name: idx_users_phone_lookup; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_users_phone_lookup ON iam.users USING btree (tenant_id, phone) WHERE (phone IS NOT NULL);


--
-- Name: idx_users_tenant_email_unique; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_users_tenant_email_unique ON iam.users USING btree (tenant_id, email) WHERE (email IS NOT NULL);


--
-- Name: idx_users_tenant_is_admin; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_users_tenant_is_admin ON iam.users USING btree (tenant_id) WHERE (user_type @> ARRAY['admin'::text]);


--
-- Name: idx_users_tenant_is_candidate; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_users_tenant_is_candidate ON iam.users USING btree (tenant_id) WHERE (user_type @> ARRAY['candidate'::text]);


--
-- Name: idx_users_tenant_is_employee; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_users_tenant_is_employee ON iam.users USING btree (tenant_id) WHERE (user_type @> ARRAY['employee'::text]);


--
-- Name: idx_users_user_types_gin; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX idx_users_user_types_gin ON iam.users USING gin (user_type);


--
-- Name: scopes_tenant_id_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX scopes_tenant_id_idx ON iam.scopes USING btree (tenant_id);


--
-- Name: sessions_expires_at_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX sessions_expires_at_idx ON iam.sessions USING btree (expires_at);


--
-- Name: sessions_tenant_user_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX sessions_tenant_user_idx ON iam.sessions USING btree (tenant_id, user_id);


--
-- Name: tenants_is_active_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX tenants_is_active_idx ON iam.tenants USING btree (is_active);


--
-- Name: users_tenant_lower_handle_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE UNIQUE INDEX users_tenant_lower_handle_idx ON iam.users USING btree (tenant_id, lower(handle));


--
-- Name: users_tenant_normalized_email_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE UNIQUE INDEX users_tenant_normalized_email_idx ON iam.users USING btree (tenant_id, normalized_email);


--
-- Name: verifications_expires_at_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX verifications_expires_at_idx ON iam.verifications USING btree (expires_at);


--
-- Name: verifications_lookup_idx; Type: INDEX; Schema: iam; Owner: -
--

CREATE INDEX verifications_lookup_idx ON iam.verifications USING btree (tenant_id, user_id, type, "to", code);


--
-- Name: access_tokens access_tokens_set_updated_at; Type: TRIGGER; Schema: iam; Owner: -
--

CREATE TRIGGER access_tokens_set_updated_at BEFORE UPDATE ON iam.access_tokens FOR EACH ROW EXECUTE FUNCTION iam.set_updated_at();


--
-- Name: account_changes account_changes_set_updated_at; Type: TRIGGER; Schema: iam; Owner: -
--

CREATE TRIGGER account_changes_set_updated_at BEFORE UPDATE ON iam.account_changes FOR EACH ROW EXECUTE FUNCTION iam.set_updated_at();


--
-- Name: domains domains_normalize_domain; Type: TRIGGER; Schema: iam; Owner: -
--

CREATE TRIGGER domains_normalize_domain BEFORE INSERT OR UPDATE ON iam.domains FOR EACH ROW EXECUTE FUNCTION iam.normalize_domain();


--
-- Name: domains domains_set_updated_at; Type: TRIGGER; Schema: iam; Owner: -
--

CREATE TRIGGER domains_set_updated_at BEFORE UPDATE ON iam.domains FOR EACH ROW EXECUTE FUNCTION iam.set_updated_at();


--
-- Name: roles roles_set_updated_at; Type: TRIGGER; Schema: iam; Owner: -
--

CREATE TRIGGER roles_set_updated_at BEFORE UPDATE ON iam.roles FOR EACH ROW EXECUTE FUNCTION iam.set_updated_at();


--
-- Name: scopes scopes_set_updated_at; Type: TRIGGER; Schema: iam; Owner: -
--

CREATE TRIGGER scopes_set_updated_at BEFORE UPDATE ON iam.scopes FOR EACH ROW EXECUTE FUNCTION iam.set_updated_at();


--
-- Name: sessions sessions_set_updated_at; Type: TRIGGER; Schema: iam; Owner: -
--

CREATE TRIGGER sessions_set_updated_at BEFORE UPDATE ON iam.sessions FOR EACH ROW EXECUTE FUNCTION iam.set_updated_at();


--
-- Name: tenants tenants_set_updated_at; Type: TRIGGER; Schema: iam; Owner: -
--

CREATE TRIGGER tenants_set_updated_at BEFORE UPDATE ON iam.tenants FOR EACH ROW EXECUTE FUNCTION iam.set_updated_at();


--
-- Name: users users_set_updated_at; Type: TRIGGER; Schema: iam; Owner: -
--

CREATE TRIGGER users_set_updated_at BEFORE UPDATE ON iam.users FOR EACH ROW EXECUTE FUNCTION iam.set_updated_at();


--
-- Name: verifications verifications_set_updated_at; Type: TRIGGER; Schema: iam; Owner: -
--

CREATE TRIGGER verifications_set_updated_at BEFORE UPDATE ON iam.verifications FOR EACH ROW EXECUTE FUNCTION iam.set_updated_at();


--
-- Name: access_token_scopes access_token_scopes_access_token_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.access_token_scopes
    ADD CONSTRAINT access_token_scopes_access_token_fkey FOREIGN KEY (tenant_id, access_token_id) REFERENCES iam.access_tokens(tenant_id, id) ON DELETE CASCADE;


--
-- Name: access_token_scopes access_token_scopes_scope_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.access_token_scopes
    ADD CONSTRAINT access_token_scopes_scope_fkey FOREIGN KEY (tenant_id, scope_id) REFERENCES iam.scopes(tenant_id, id) ON DELETE RESTRICT;


--
-- Name: access_tokens access_tokens_tenant_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.access_tokens
    ADD CONSTRAINT access_tokens_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES iam.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: access_tokens access_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.access_tokens
    ADD CONSTRAINT access_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES iam.users(id) ON DELETE CASCADE;


--
-- Name: account_changes account_changes_tenant_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.account_changes
    ADD CONSTRAINT account_changes_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES iam.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: account_changes account_changes_user_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.account_changes
    ADD CONSTRAINT account_changes_user_id_fkey FOREIGN KEY (user_id) REFERENCES iam.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: accounts accounts_tenant_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.accounts
    ADD CONSTRAINT accounts_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES iam.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: accounts accounts_user_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.accounts
    ADD CONSTRAINT accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES iam.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: domains domains_tenant_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.domains
    ADD CONSTRAINT domains_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES iam.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: features features_tenant_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.features
    ADD CONSTRAINT features_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES iam.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_permission_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.role_permissions
    ADD CONSTRAINT role_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES iam.permissions(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_tenant_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.role_permissions
    ADD CONSTRAINT role_permissions_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES iam.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_tenant_role_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.role_permissions
    ADD CONSTRAINT role_permissions_tenant_role_fkey FOREIGN KEY (tenant_id, role_id) REFERENCES iam.roles(tenant_id, id) ON DELETE CASCADE;


--
-- Name: roles roles_tenant_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.roles
    ADD CONSTRAINT roles_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES iam.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: scopes scopes_tenant_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.scopes
    ADD CONSTRAINT scopes_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES iam.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: sessions sessions_tenant_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.sessions
    ADD CONSTRAINT sessions_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES iam.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: sessions sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.sessions
    ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES iam.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: user_roles user_roles_tenant_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.user_roles
    ADD CONSTRAINT user_roles_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES iam.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: user_roles user_roles_tenant_role_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.user_roles
    ADD CONSTRAINT user_roles_tenant_role_fkey FOREIGN KEY (tenant_id, role_id) REFERENCES iam.roles(tenant_id, id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES iam.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: users users_tenant_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.users
    ADD CONSTRAINT users_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES iam.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: verifications verifications_tenant_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.verifications
    ADD CONSTRAINT verifications_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES iam.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: verifications verifications_user_id_fkey; Type: FK CONSTRAINT; Schema: iam; Owner: -
--

ALTER TABLE ONLY iam.verifications
    ADD CONSTRAINT verifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES iam.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: access_token_scopes; Type: ROW SECURITY; Schema: iam; Owner: -
--

ALTER TABLE iam.access_token_scopes ENABLE ROW LEVEL SECURITY;

--
-- Name: access_tokens; Type: ROW SECURITY; Schema: iam; Owner: -
--

ALTER TABLE iam.access_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: account_changes; Type: ROW SECURITY; Schema: iam; Owner: -
--

ALTER TABLE iam.account_changes ENABLE ROW LEVEL SECURITY;

--
-- Name: accounts; Type: ROW SECURITY; Schema: iam; Owner: -
--

ALTER TABLE iam.accounts ENABLE ROW LEVEL SECURITY;

--
-- Name: domains; Type: ROW SECURITY; Schema: iam; Owner: -
--

ALTER TABLE iam.domains ENABLE ROW LEVEL SECURITY;

--
-- Name: features; Type: ROW SECURITY; Schema: iam; Owner: -
--

ALTER TABLE iam.features ENABLE ROW LEVEL SECURITY;

--
-- Name: role_permissions; Type: ROW SECURITY; Schema: iam; Owner: -
--

ALTER TABLE iam.role_permissions ENABLE ROW LEVEL SECURITY;

--
-- Name: roles; Type: ROW SECURITY; Schema: iam; Owner: -
--

ALTER TABLE iam.roles ENABLE ROW LEVEL SECURITY;

--
-- Name: scopes; Type: ROW SECURITY; Schema: iam; Owner: -
--

ALTER TABLE iam.scopes ENABLE ROW LEVEL SECURITY;

--
-- Name: sessions; Type: ROW SECURITY; Schema: iam; Owner: -
--

ALTER TABLE iam.sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: access_token_scopes tenant_isolation; Type: POLICY; Schema: iam; Owner: -
--

CREATE POLICY tenant_isolation ON iam.access_token_scopes USING (((tenant_id)::text = (iam.current_tenant_id())::text)) WITH CHECK (((tenant_id)::text = (iam.current_tenant_id())::text));


--
-- Name: access_tokens tenant_isolation; Type: POLICY; Schema: iam; Owner: -
--

CREATE POLICY tenant_isolation ON iam.access_tokens USING (((tenant_id)::text = (iam.current_tenant_id())::text)) WITH CHECK (((tenant_id)::text = (iam.current_tenant_id())::text));


--
-- Name: account_changes tenant_isolation; Type: POLICY; Schema: iam; Owner: -
--

CREATE POLICY tenant_isolation ON iam.account_changes USING (((tenant_id)::text = (iam.current_tenant_id())::text)) WITH CHECK (((tenant_id)::text = (iam.current_tenant_id())::text));


--
-- Name: accounts tenant_isolation; Type: POLICY; Schema: iam; Owner: -
--

CREATE POLICY tenant_isolation ON iam.accounts USING (((tenant_id)::text = (iam.current_tenant_id())::text)) WITH CHECK (((tenant_id)::text = (iam.current_tenant_id())::text));


--
-- Name: domains tenant_isolation; Type: POLICY; Schema: iam; Owner: -
--

CREATE POLICY tenant_isolation ON iam.domains USING (((tenant_id)::text = (iam.current_tenant_id())::text)) WITH CHECK (((tenant_id)::text = (iam.current_tenant_id())::text));


--
-- Name: features tenant_isolation; Type: POLICY; Schema: iam; Owner: -
--

CREATE POLICY tenant_isolation ON iam.features USING (((tenant_id)::text = (iam.current_tenant_id())::text)) WITH CHECK (((tenant_id)::text = (iam.current_tenant_id())::text));


--
-- Name: role_permissions tenant_isolation; Type: POLICY; Schema: iam; Owner: -
--

CREATE POLICY tenant_isolation ON iam.role_permissions USING (((tenant_id)::text = (iam.current_tenant_id())::text)) WITH CHECK (((tenant_id)::text = (iam.current_tenant_id())::text));


--
-- Name: roles tenant_isolation; Type: POLICY; Schema: iam; Owner: -
--

CREATE POLICY tenant_isolation ON iam.roles USING (((tenant_id)::text = (iam.current_tenant_id())::text)) WITH CHECK (((tenant_id)::text = (iam.current_tenant_id())::text));


--
-- Name: scopes tenant_isolation; Type: POLICY; Schema: iam; Owner: -
--

CREATE POLICY tenant_isolation ON iam.scopes USING (((tenant_id)::text = (iam.current_tenant_id())::text)) WITH CHECK (((tenant_id)::text = (iam.current_tenant_id())::text));


--
-- Name: sessions tenant_isolation; Type: POLICY; Schema: iam; Owner: -
--

CREATE POLICY tenant_isolation ON iam.sessions USING (((tenant_id)::text = (iam.current_tenant_id())::text)) WITH CHECK (((tenant_id)::text = (iam.current_tenant_id())::text));


--
-- Name: user_roles tenant_isolation; Type: POLICY; Schema: iam; Owner: -
--

CREATE POLICY tenant_isolation ON iam.user_roles USING (((tenant_id)::text = (iam.current_tenant_id())::text)) WITH CHECK (((tenant_id)::text = (iam.current_tenant_id())::text));


--
-- Name: users tenant_isolation; Type: POLICY; Schema: iam; Owner: -
--

CREATE POLICY tenant_isolation ON iam.users USING (((tenant_id)::text = (iam.current_tenant_id())::text)) WITH CHECK (((tenant_id)::text = (iam.current_tenant_id())::text));


--
-- Name: verifications tenant_isolation; Type: POLICY; Schema: iam; Owner: -
--

CREATE POLICY tenant_isolation ON iam.verifications USING (((tenant_id)::text = (iam.current_tenant_id())::text)) WITH CHECK (((tenant_id)::text = (iam.current_tenant_id())::text));


--
-- Name: user_roles; Type: ROW SECURITY; Schema: iam; Owner: -
--

ALTER TABLE iam.user_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: users; Type: ROW SECURITY; Schema: iam; Owner: -
--

ALTER TABLE iam.users ENABLE ROW LEVEL SECURITY;

--
-- Name: verifications; Type: ROW SECURITY; Schema: iam; Owner: -
--

ALTER TABLE iam.verifications ENABLE ROW LEVEL SECURITY;

