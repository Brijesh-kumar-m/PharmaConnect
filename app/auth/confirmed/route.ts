import { type NextRequest } from "next/server";
import { addSession } from "../../../lib/customer-auth";
import { operatorIdentity, personalMode } from "../../../lib/access";
import { configured, database } from "../../../lib/platform";
import {
  emailLogin,
  flowCookie,
  go,
  sessionResponse,
} from "../../../lib/login";

export async function GET(req: NextRequest) {
  if (!configured) return go("/login?reason=setup");
  const flow = req.cookies.get(flowCookie)?.value || "";
  const operator = flow.startsWith("operator."),
    login = operator ? "/admin/login" : "/login";
  if (!personalMode() && !operator) return go("/login?reason=confirmed#done");
  const code = req.nextUrl.searchParams.get("code");
  const verifier = operator ? flow.slice("operator.".length) : flow;
  if (!verifier || !code || code.length > 512)
    return go(login + "?reason=expired");
  try {
    const { data, error } =
      await emailLogin(verifier).auth.exchangeCodeForSession(code);
    if (!error) {
      const response = sessionResponse(data.user, data.session, operator);
      if (
        operator &&
        data.user?.email_confirmed_at &&
        data.session &&
        operatorIdentity(data.user.id, data.user.email || "")
      ) {
        await database().batch([
          addSession(
            data.session.access_token,
            data.user.id,
            "operator",
            data.session.expires_in,
          ),
        ]);
      }
      return response;
    }
  } catch {
    return go(login + "?reason=setup");
  }
  return go(login + "?reason=expired");
}
