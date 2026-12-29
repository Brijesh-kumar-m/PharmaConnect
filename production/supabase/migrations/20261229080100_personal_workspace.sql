-- Run once after provisioning a dedicated LOGIN role with no administrative attributes.
-- The role is only used by the trusted Next.js service. It never logs in from a browser.
DO $setup$
DECLARE t text;
BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='pc_workspace_srv') THEN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='pc_workspace_srv' AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb)) THEN
   RAISE EXCEPTION 'Expected a restricted workspace role';
  END IF;
  GRANT USAGE ON SCHEMA pharma TO pc_workspace_srv;
  GRANT SELECT ON pharma.workspaces TO pc_workspace_srv;
  GRANT SELECT,INSERT ON pharma.pc_audit,pharma.pc_versions TO pc_workspace_srv;
  GRANT SELECT,INSERT,UPDATE ON pharma.pc_pharmacies,pharma.pc_documents,pharma.pc_accounts,pharma.pc_limits TO pc_workspace_srv;
  GRANT SELECT,INSERT,DELETE ON pharma.pc_members,pharma.pc_inventory TO pc_workspace_srv;
  GRANT USAGE ON SEQUENCE pharma.pc_inventory_rowid_seq TO pc_workspace_srv;
  FOREACH t IN ARRAY ARRAY['workspaces','pc_accounts','pc_pharmacies','pc_members','pc_inventory','pc_documents','pc_audit','pc_versions','pc_limits'] LOOP
   EXECUTE format('CREATE POLICY workspace_service ON pharma.%I FOR ALL TO pc_workspace_srv USING (true) WITH CHECK (true)',t);
  END LOOP;
 END IF;
END $setup$;
-- Storage operations use the signed-in user's JWT, never a project-wide secret.
DO $storage$
DECLARE predicate text := $expr$bucket_id='pharmacy-licences'
 AND split_part(name,'/',1)=(SELECT auth.uid())::text
 AND split_part(name,'/',2) IN (SELECT id FROM pharma.pc_pharmacies WHERE owner=(SELECT auth.uid())::text)
 AND name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}/[a-f0-9-]{36}$'$expr$;
BEGIN
 IF to_regclass('storage.objects') IS NOT NULL THEN
  EXECUTE 'CREATE POLICY pc_licence_read ON storage.objects FOR SELECT TO authenticated USING ('||predicate||')';
  EXECUTE 'CREATE POLICY pc_licence_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK ('||predicate||')';
  EXECUTE 'CREATE POLICY pc_licence_remove ON storage.objects FOR DELETE TO authenticated USING ('||predicate||')';
 END IF;
END $storage$;
