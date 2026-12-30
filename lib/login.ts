import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { operatorCookie, cookieName } from "./platform";
import { operatorIdentity, permittedEmail } from "./access";

export const flowCookie = "pc_flow";
export const cookieOptions = {
  httpOnly: true,
  path: "/",
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};
export function go(url: string) {
  return new NextResponse(null, {
    status: 303,
    headers: {
      Location: url,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
// The SDK owns PKCE. Only persist its short-lived verifier between requests.
export function emailLogin(initial = "") {
  let verifier = initial;
  const client = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: {
        persistSession: true,
        flowType: "pkce",
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storage: {
          getItem(key) {
            return key.endsWith("-code-verifier") ? verifier || null : null;
          },
          setItem(key, v) {
            if (key.endsWith("-code-verifier")) verifier = v;
          },
          removeItem(key) {
            if (key.endsWith("-code-verifier")) verifier = "";
          },
        },
      },
    },
  );
  return { auth: client.auth, verifier: () => verifier };
}

export function sessionResponse(
  user: { id?: string; email?: string; email_confirmed_at?: string } | null,
  session: { access_token: string; expires_in: number } | null,
  operator = false,
) {
  if (
    !session ||
    !user?.email_confirmed_at ||
    !user.email ||
    !permittedEmail(user.email) ||
    (operator && !operatorIdentity(user.id || "", user.email))
  )
    return go(
      operator ? "/admin/login?reason=invalid" : "/login?reason=invalid",
    );
  const r = go(operator ? "/admin" : "/");
  r.cookies.set(operator ? operatorCookie : cookieName, session.access_token, {
    ...cookieOptions,
    maxAge: session.expires_in,
  });
  r.cookies.delete(flowCookie);
  return r;
}
