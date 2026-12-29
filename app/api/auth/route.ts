import { appOrigin } from "../../../lib/origin";
import { authentication, cookieName, configured } from "../../../lib/platform";
import { personalMode, permittedEmail } from "../../../lib/access";
import {
  cookieOptions,
  emailLogin,
  flowCookie,
  go,
  sessionResponse,
} from "../../../lib/login";
export async function POST(req: Request) {
  if (
    req.headers.get("origin") !== appOrigin(req) ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return new Response("Invalid request", { status: 403 });
  if (!configured) return go("/login?reason=setup");
  if (
    Number(req.headers.get("content-length") || 0) > 8192 ||
    !req.headers
      .get("content-type")
      ?.startsWith("application/x-www-form-urlencoded")
  )
    return new Response("Invalid sign-in request", { status: 400 });
  const form = await req.formData(),
    action = form.get("action");
  if (action === "out") {
    const r = go("/");
    r.cookies.delete(cookieName);
    r.cookies.delete(flowCookie);
    return r;
  }
  const email = String(form.get("email") || "")
    .trim()
    .toLowerCase();
  if (!email || email.length > 254 || !permittedEmail(email))
    return go("/login?reason=invalid");
  const emailRedirectTo = appOrigin(req) + "/auth/confirmed";
  try {
    if (personalMode()) {
      if (action !== "link") return go("/login?reason=invalid");
      const flow = emailLogin();
      const { error } = await flow.auth.signInWithOtp({
        email,
        options: { emailRedirectTo },
      });
      if (error || !flow.verifier())
        return go(
          error?.status === 429 ? "/login?reason=limit" : "/login?reason=setup",
        );
      const r = go("/login?reason=sent");
      r.cookies.set(flowCookie, flow.verifier(), {
        ...cookieOptions,
        maxAge: 3600,
      });
      return r;
    }
    const password = String(form.get("password") || "");
    if (
      !["login", "register"].includes(String(action)) ||
      password.length < 8 ||
      password.length > 256
    )
      return go("/login?reason=invalid");
    const { auth } = authentication();
    const { data, error } =
      action === "register"
        ? await auth.signUp({ email, password, options: { emailRedirectTo } })
        : await auth.signInWithPassword({ email, password });
    if (error) return go("/login?reason=invalid");
    if (!data.session) return go("/login?reason=confirm");
    return sessionResponse(data.user, data.session);
  } catch {
    return go("/login?reason=setup");
  }
}
