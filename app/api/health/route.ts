import { configured, database } from "../../../lib/platform";
import { personalMode } from "../../../lib/access";
export const dynamic = "force-dynamic";
let checkedAt = 0;
export async function GET() {
  if (!configured || !personalMode())
    return new Response(null, { status: 404 });
  if (Date.now() - checkedAt > 60000) {
    try {
      const [rows, auth] = await Promise.all([
        database().all<{ ok: boolean }>([
          `SELECT
          has_table_privilege(current_user,'pharma.pc_pharmacies','INSERT')
          AND has_table_privilege(current_user,'pharma.pc_accounts','UPDATE')
          AND has_table_privilege(current_user,'pharma.pc_customers','INSERT')
          AND has_table_privilege(current_user,'pharma.pc_login_sessions','DELETE')
          AND NOT has_table_privilege('authenticated','pharma.pc_customers','SELECT')
          AND NOT has_table_privilege('anon','pharma.pc_login_sessions','SELECT')
          AND NOT has_table_privilege(current_user,'pharma.pc_versions','DELETE')
          AND NOT has_table_privilege('authenticated','pharma.pc_pharmacies','UPDATE')
          AND (SELECT count(*) FROM pg_policies WHERE tablename='objects'
          AND schemaname='storage' AND policyname IN ('pc_licence_upload','pc_licence_remove','pc_licence_read')) = 3
          AND NOT (SELECT rolbypassrls OR rolcreaterole OR rolsuper FROM pg_roles WHERE rolname=current_user)
          AS ok`,
        ]),
        fetch(process.env.SUPABASE_URL + "/auth/v1/settings", {
          headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY! },
          cache: "no-store",
        }),
      ]);
      if (!rows[0]?.ok || !auth.ok || !(await auth.json()).external?.email)
        throw Error("configuration");
      checkedAt = Date.now();
    } catch (e) {
      console.error(
        "Workspace readiness",
        (e as { code?: string }).code || "configuration",
      );
      return Response.json({ ready: false }, { status: 503 });
    }
  }
  return Response.json(
    { ready: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
