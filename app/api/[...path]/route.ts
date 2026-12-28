import { database, identify } from "../../../lib/platform";
import { handle } from "../../../lib/routes";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  return handle(req, database(), await identify());
}
export const POST = GET;
