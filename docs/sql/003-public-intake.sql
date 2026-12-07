-- Public requests retain company/contact details without creating IAM identities.
ALTER TABLE support.tickets
  ADD COLUMN submitted_via text NOT NULL DEFAULT 'account' CHECK (submitted_via IN ('account','public')),
  ADD COLUMN company_name text NOT NULL DEFAULT '' CHECK (length(company_name) <= 200),
  ADD COLUMN company_tin text NOT NULL DEFAULT '' CHECK (length(company_tin) <= 40),
  ADD COLUMN company_address text NOT NULL DEFAULT '' CHECK (length(company_address) <= 500),
  ADD COLUMN contact_phone text NOT NULL DEFAULT '' CHECK (length(contact_phone) <= 40),
  ADD CONSTRAINT public_company_required CHECK (submitted_via <> 'public' OR (length(company_name) >= 2 AND requester_email IS NOT NULL));
