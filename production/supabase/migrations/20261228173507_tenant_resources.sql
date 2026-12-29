-- Apply after the core migration in a transaction.
SET LOCAL search_path TO pharma, pg_catalog;
ALTER TABLE pc_inventory ADD CONSTRAINT inventory_owner FOREIGN KEY (store) REFERENCES pc_pharmacies(id);
ALTER TABLE pc_members ADD CONSTRAINT membership_owner FOREIGN KEY (store) REFERENCES pc_pharmacies(id);
ALTER TABLE pc_documents ADD CONSTRAINT document_owner FOREIGN KEY (store) REFERENCES pc_pharmacies(id);
ALTER TABLE pc_audit ADD CONSTRAINT audit_owner FOREIGN KEY (store) REFERENCES pc_pharmacies(id);
ALTER TABLE pc_versions ADD CONSTRAINT snapshot_owner FOREIGN KEY (store) REFERENCES pc_pharmacies(id);
ALTER TABLE pc_versions ADD CONSTRAINT version_in_store UNIQUE (store,id);
ALTER TABLE pc_pharmacies ADD CONSTRAINT published_in_store FOREIGN KEY (id,live) REFERENCES pc_versions(store,id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE pc_members ADD CONSTRAINT staff_role CHECK (role in ('Viewer','Staff','Publisher'));
CREATE INDEX pharmacies_owner ON pc_pharmacies(owner);
CREATE TABLE notifications(
 id text PRIMARY KEY, store text NOT NULL REFERENCES pc_pharmacies(id),
 kind text NOT NULL, created_at timestamptz DEFAULT now(), sent_at timestamptz, lease_until timestamptz
);
CREATE INDEX notification_by_store ON notifications(store,created_at);
CREATE TABLE domains(
 hostname text PRIMARY KEY, store text NOT NULL REFERENCES pc_pharmacies(id),
 verified_at timestamptz, enabled boolean NOT NULL DEFAULT false,
 CHECK (NOT enabled OR verified_at IS NOT NULL), CHECK (hostname=lower(hostname))
);
CREATE INDEX domains_store ON domains(store);
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE domains ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON notifications,domains FROM PUBLIC,anon,authenticated;
GRANT SELECT ON notifications,domains TO authenticated;
CREATE POLICY owner_read ON notifications FOR SELECT TO authenticated USING(store IN (SELECT id FROM pharma.pc_pharmacies WHERE owner=(select auth.uid())::text));
CREATE POLICY owner_read ON domains FOR SELECT TO authenticated USING(store IN (SELECT id FROM pharma.pc_pharmacies WHERE owner=(select auth.uid())::text));

-- Each reporting view respects the caller's row policies on the underlying tables.
CREATE VIEW profiles WITH (security_invoker=true) AS SELECT id AS user_id,lang,selected AS current_tenant FROM pc_accounts;
CREATE VIEW pharmacies WITH (security_invoker=true) AS SELECT id AS tenant_id,owner,slug,active,data::jsonb->'profile' AS business FROM pc_pharmacies;
CREATE VIEW memberships WITH (security_invoker=true) AS SELECT store AS tenant_id,email,role FROM pc_members;
CREATE VIEW inventory WITH (security_invoker=true) AS SELECT store AS tenant_id,id,data::jsonb AS medicine FROM pc_inventory;
CREATE VIEW drug_licences WITH (security_invoker=true) AS SELECT tenant_id,business->>'licence' AS number,business->>'licenceExpiry' AS valid_until FROM pharmacies;
CREATE VIEW pharmacists WITH (security_invoker=true) AS SELECT tenant_id,business->>'pharmacist' AS name,business->>'registration' AS registration FROM pharmacies;
CREATE VIEW websites WITH (security_invoker=true) AS SELECT id AS tenant_id,slug,live,active,data::jsonb->'profile'->>'accent' AS theme FROM pc_pharmacies;
CREATE VIEW stock_snapshots WITH (security_invoker=true) AS SELECT store AS tenant_id,id,reviewer,published,data::jsonb AS snapshot FROM pc_versions;
CREATE VIEW stock_snapshot_items WITH (security_invoker=true) AS SELECT tenant_id,id AS snapshot_id,item FROM stock_snapshots CROSS JOIN LATERAL jsonb_array_elements(snapshot->'items') AS i(item);
CREATE VIEW compliance_rules WITH (security_invoker=true) AS SELECT id AS tenant_id,data::jsonb->'profile'->>'type' AS pharmacy_type,data::jsonb->'rules' AS policy FROM pc_pharmacies;
CREATE VIEW subscriptions WITH (security_invoker=true) AS SELECT id AS tenant_id,data::jsonb->>'plan' AS plan,data::jsonb->>'requested' AS requested FROM pc_pharmacies;
CREATE VIEW payments WITH (security_invoker=true) AS SELECT id AS tenant_id,receipt FROM pc_pharmacies CROSS JOIN LATERAL jsonb_array_elements(data::jsonb->'payments') AS p(receipt);
CREATE VIEW support_tickets WITH (security_invoker=true) AS SELECT id AS tenant_id,ticket FROM pc_pharmacies CROSS JOIN LATERAL jsonb_array_elements(data::jsonb->'tickets') AS t(ticket);
CREATE VIEW audit_logs WITH (security_invoker=true) AS SELECT store AS tenant_id,id,actor,event,created FROM pc_audit;
GRANT SELECT ON profiles,pharmacies,memberships,inventory,drug_licences,pharmacists,websites,stock_snapshots,stock_snapshot_items,compliance_rules,subscriptions,payments,support_tickets,audit_logs TO authenticated;
-- Downloads use owner-checked server links. No public object policies.
DO $$ BEGIN
 IF to_regclass('storage.buckets') IS NOT NULL THEN
  INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  VALUES('pharmacy-licences','pharmacy-licences',false,500000,ARRAY['image/jpeg','image/png','application/pdf'])
  ON CONFLICT(id) DO UPDATE SET public=false, file_size_limit=500000,allowed_mime_types=EXCLUDED.allowed_mime_types;
 END IF;
END $$;

-- Operators may curate reference entries separately. Tenant uploads never feed this catalogue.
CREATE TABLE medicine_master(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 250),
 generic text NOT NULL DEFAULT '', strength text NOT NULL DEFAULT '', form text NOT NULL DEFAULT '',
 active boolean NOT NULL DEFAULT false,
 UNIQUE (name, generic, strength, form)
);
ALTER TABLE medicine_master ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON medicine_master FROM PUBLIC,anon,authenticated;
GRANT SELECT ON medicine_master TO authenticated;
CREATE POLICY published_reference ON medicine_master FOR SELECT TO authenticated USING(active);
CREATE VIEW compliance_checks WITH (security_invoker=true) AS
 SELECT tenant_id,id AS snapshot_id,published,entry
 FROM stock_snapshots CROSS JOIN LATERAL jsonb_array_elements(snapshot->'checks') AS c(entry);
GRANT SELECT ON compliance_checks TO authenticated;
