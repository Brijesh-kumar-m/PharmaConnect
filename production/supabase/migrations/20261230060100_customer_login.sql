-- App-only credentials. Supabase Auth still verifies the existing owner and the developer.
CREATE TABLE pharma.pc_customers (
  id text PRIMARY KEY CHECK (id ~ '^customer-[0-9a-f-]{36}$'),
  username text NOT NULL UNIQUE CHECK (username ~ '^[a-z][a-z0-9_]{3,31}$'),
  password_hash text NOT NULL,
  recovery_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE pharma.pc_login_sessions (
  digest text PRIMARY KEY,
  identity_id text NOT NULL,
  portal text NOT NULL CHECK (portal IN ('customer','operator')),
  expires_at timestamptz NOT NULL
);
CREATE INDEX pc_login_expiry ON pharma.pc_login_sessions(expires_at);
CREATE INDEX pc_login_identity ON pharma.pc_login_sessions(identity_id);
ALTER TABLE pharma.pc_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE pharma.pc_login_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pharma.pc_customers, pharma.pc_login_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE(password_hash,recovery_hash) ON pharma.pc_customers TO pc_workspace_srv;
GRANT SELECT, INSERT, DELETE ON pharma.pc_login_sessions TO pc_workspace_srv;
CREATE POLICY pc_server_credentials ON pharma.pc_customers FOR ALL TO pc_workspace_srv USING (true) WITH CHECK (true);
CREATE POLICY pc_server_sessions ON pharma.pc_login_sessions FOR ALL TO pc_workspace_srv USING (true) WITH CHECK (true);
