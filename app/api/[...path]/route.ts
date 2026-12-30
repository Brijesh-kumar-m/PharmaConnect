import { demoEnabled } from "../../../lib/access";
import { database, identify, configured } from "../../../lib/platform";
import { handle } from "../../../lib/routes";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const path = new URL(req.url).pathname;
  if (
    path.startsWith("/api/public/") &&
    (path === "/api/public/sample-pharmacy/stock" ? !demoEnabled : !configured)
  )
    return Response.json({ error: "Unavailable" }, { status: 404 });
  if (path === "/api/payments/webhook") {
    if (!configured)
      return Response.json({ error: "Unavailable" }, { status: 404 });
    return handle(req, database(), null);
  }
  const operator =
    path === "/api/platform" ||
    path.startsWith("/api/platform/") ||
    path === "/api/payments/connection";
  const u =
    !configured || path.startsWith("/api/public/")
      ? null
      : await identify(operator);
  const db = database();
  if (u?.id.startsWith("customer-")) db.vault = undefined;
  return handle(req, db, u);
}
export const POST = GET,
  PATCH = GET,
  DELETE = GET;
