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
  const u =
    !configured || path.startsWith("/api/public/") ? null : await identify();
  return handle(req, database(), u);
}
export const POST = GET,
  PATCH = GET,
  DELETE = GET;
