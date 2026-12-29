import { NextResponse } from "next/server";
import { appOrigin } from "../../../lib/origin";
import { authentication, cookieName, configured } from "../../../lib/platform";
const go = (url: string) =>
  new NextResponse(null, {
    status: 303,
    headers: { Location: url, "Cache-Control": "no-store" },
  });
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
    return r;
  }
  const email = String(form.get("email") || "").trim(),
    password = String(form.get("password") || "");
  if (!email || !password || email.length > 254 || password.length > 256)
    return go("/login?reason=invalid");
  try {
    const { auth } = authentication();
    const { data, error } =
      action === "register"
        ? await auth.signUp({ email, password })
        : await auth.signInWithPassword({ email, password });
    if (error) return go("/login?reason=invalid");
    if (!data.session) return go("/login?reason=confirm");
    if (!data.user?.email_confirmed_at) return go("/login?reason=confirm");
    const response = go("/");
    response.cookies.set(cookieName, data.session.access_token, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: data.session.expires_in,
    });
    return response;
  } catch {
    return go("/login?reason=setup");
  }
}
