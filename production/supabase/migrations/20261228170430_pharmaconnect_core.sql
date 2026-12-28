CREATE SCHEMA pharma;
REVOKE ALL ON SCHEMA pharma FROM PUBLIC, anon, authenticated;
SET LOCAL search_path TO pharma, pg_catalog;
CREATE TABLE workspaces (
	owner_id text PRIMARY KEY NOT NULL,
	data text NOT NULL,
	revision integer DEFAULT 1 NOT NULL,
	updated_at text NOT NULL
);
CREATE TABLE pc_accounts (
	id text PRIMARY KEY NOT NULL,
	lang text NOT NULL,
	selected text NOT NULL
);

CREATE TABLE pc_audit (
	id text PRIMARY KEY NOT NULL,
	store text NOT NULL,
	actor text NOT NULL,
	event text NOT NULL,
	created text NOT NULL
);

CREATE TABLE pc_documents (
	store text PRIMARY KEY NOT NULL,
	content text NOT NULL
);

CREATE TABLE pc_inventory (rowid bigint GENERATED ALWAYS AS IDENTITY,
	store text NOT NULL,
	id text NOT NULL,
	data text NOT NULL,
	PRIMARY KEY(store, id)
);

CREATE TABLE pc_limits (
	id text PRIMARY KEY NOT NULL,
	hits integer NOT NULL,
	minute integer NOT NULL
);

CREATE TABLE pc_members (
	store text NOT NULL,
	email text NOT NULL,
	role text NOT NULL,
	PRIMARY KEY(store, email)
);

CREATE TABLE pc_pharmacies (
	id text PRIMARY KEY NOT NULL,
	owner text NOT NULL,
	slug text NOT NULL,
	data text NOT NULL,
	rev integer NOT NULL,
	stamp text NOT NULL,
	live text,
	active integer NOT NULL
);

CREATE UNIQUE INDEX pc_pharmacies_slug_unique ON pc_pharmacies (slug);
CREATE TABLE pc_versions (
	id text PRIMARY KEY NOT NULL,
	store text NOT NULL,
	data text NOT NULL,
	reviewer text NOT NULL,
	published text NOT NULL
);

CREATE INDEX inventory_store ON pc_inventory(store,rowid);
CREATE INDEX members_email ON pc_members(email,store);
CREATE INDEX versions_by_store ON pc_versions(store,published);
CREATE INDEX audit_by_store ON pc_audit(store,created);
REVOKE ALL ON ALL TABLES IN SCHEMA pharma FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA pharma TO authenticated;
ALTER TABLE pc_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE pc_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE pc_pharmacies ENABLE ROW LEVEL SECURITY;
ALTER TABLE pc_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE pc_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE pc_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE pc_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE pc_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
-- No browser role may write. Staff operations go through fresh email verification and server-side membership checks.
GRANT SELECT ON pc_accounts, pc_pharmacies, pc_inventory, pc_versions, pc_audit, pc_documents, pc_members TO authenticated;
CREATE POLICY own_account ON pc_accounts FOR SELECT TO authenticated USING (id = (select auth.uid())::text);
CREATE POLICY owned_store ON pc_pharmacies FOR SELECT TO authenticated USING (owner = (select auth.uid())::text);
CREATE POLICY owner_read ON pc_inventory FOR SELECT TO authenticated USING (store IN (SELECT id FROM pharma.pc_pharmacies WHERE owner = (select auth.uid())::text));
CREATE POLICY owner_read ON pc_versions FOR SELECT TO authenticated USING (store IN (SELECT id FROM pharma.pc_pharmacies WHERE owner = (select auth.uid())::text));
CREATE POLICY owner_read ON pc_audit FOR SELECT TO authenticated USING (store IN (SELECT id FROM pharma.pc_pharmacies WHERE owner = (select auth.uid())::text));
CREATE POLICY owner_read ON pc_documents FOR SELECT TO authenticated USING (store IN (SELECT id FROM pharma.pc_pharmacies WHERE owner = (select auth.uid())::text));
CREATE POLICY owner_read ON pc_members FOR SELECT TO authenticated USING (store IN (SELECT id FROM pharma.pc_pharmacies WHERE owner = (select auth.uid())::text));
