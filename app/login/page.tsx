import { ArrowRight, Mail, Plus, ShieldCheck } from "lucide-react";
import { configured } from "../../lib/platform";
import { demoEnabled, personalMode } from "../../lib/access";
export const dynamic = "force-dynamic";
const reasons: Record<string, string> = {
  sent: "Check your inbox. Open the newest sign-in link in this same browser on this device.",
  expired:
    "That link expired or opened in another browser. Request a new link here.",
  setup: "Sign-in is temporarily unavailable. Please try again later.",
  confirm: "Confirm your email before signing in.",
  confirmed: "Email verified. You can now sign in.",
  invalid: "Check your email and access details. This workspace is restricted.",
  limit:
    "Please wait before requesting another email. Check your inbox for the last link.",
};
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; action?: string }>;
}) {
  if (!configured)
    return (
      <main className="empty-screen">
        <h1>PharmaConnect</h1>
        <p>
          {demoEnabled
            ? "Real account sign-in is disabled in this demo."
            : "Sign-in is unavailable."}
        </p>
        <a className="btn primary" href="/">
          Back to home
        </a>
      </main>
    );
  const { reason, action } = await searchParams;
  const personal = personalMode(),
    out = action === "out";
  return (
    <main className="pc-login">
      <form action="/api/auth" method="post">
        <a href="/" className="shop-logo">
          <span>
            <Plus strokeWidth={5} />
          </span>{" "}
          PharmaConnect
        </a>
        <h1>{out ? "Sign out?" : "Your workspace"}</h1>
        {out ? (
          <button className="btn primary" value="out" name="action">
            Sign out
          </button>
        ) : (
          <>
            <p>
              {personal
                ? "Use the authorized project email. Your sign-in link will open a private workspace."
                : "Sign in to manage your pharmacy website."}
            </p>
            {reason && Object.hasOwn(reasons, reason) && (
              <p role="status">{reasons[reason]}</p>
            )}
            <label className="field">
              Email address
              <input
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                required
                name="email"
              />
            </label>
            {personal ? (
              <button className="btn primary" value="link" name="action">
                <Mail size={18} /> Send sign-in link
              </button>
            ) : (
              <>
                <label className="field">
                  Password
                  <input
                    type="password"
                    minLength={8}
                    maxLength={256}
                    required
                    name="password"
                  />
                </label>
                <button className="btn primary" value="login" name="action">
                  Sign in <ArrowRight size={17} />
                </button>
                <button className="btn outline" value="register" name="action">
                  Create account
                </button>
              </>
            )}
            {personal && (
              <small>
                <ShieldCheck size={16} /> Personal testing only. No charges.
              </small>
            )}
          </>
        )}
        <a href="/">Back to home</a>
      </form>
    </main>
  );
}
