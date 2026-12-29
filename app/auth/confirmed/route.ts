import { type NextRequest } from "next/server";
import { personalMode } from "../../../lib/access";
import { configured } from "../../../lib/platform";
import {
  emailLogin,
  flowCookie,
  go,
  sessionResponse,
} from "../../../lib/login";

export async function GET(req: NextRequest) {
  if (!configured) return go("/login?reason=setup");
  if (!personalMode()) return go("/login?reason=confirmed#done");
  const code = req.nextUrl.searchParams.get("code");
  const verifier = req.cookies.get(flowCookie)?.value;
  if (!verifier || !code || code.length > 512)
    return go("/login?reason=expired");
  try {
    const { data, error } =
      await emailLogin(verifier).auth.exchangeCodeForSession(code);
    if (!error) return sessionResponse(data.user, data.session);
  } catch {
    return go("/login?reason=setup");
  }
  return go("/login?reason=expired");
}
