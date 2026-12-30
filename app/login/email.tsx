import { Mail, Plus, ShieldCheck } from "lucide-react";
import { personalMode } from "../../lib/access";
const reasons: Record<string, string> = {
  sent: "If your address is eligible, a sign-in link is on its way. Open the newest link in this browser on this device.",
  expired:
    "Your link expired or opened in another browser. Request a new one here.",
  setup: "Sign-in is temporarily unavailable. Please try again later.",
  confirm: "Confirm your email before signing in.",
  confirmed: "Email verified. You can now sign in.",
  invalid: "Check your sign-in details and try again.",
  limit:
    "Please wait before requesting another email. Check your inbox for the last link.",
};
export function EmailForm({
  operator = false,
  out = false,
  reason,
}: {
  operator?: boolean;
  out?: boolean;
  reason?: string;
}) {
  const link = operator || personalMode();
  return (
    <main className={"pc-login" + (operator ? " pc-operator" : "")}>
      <form action="/api/auth" method="post">
        <a href="/" className="shop-logo">
          <span>{operator ? <ShieldCheck /> : <Plus strokeWidth={5} />}</span>{" "}
          PharmaConnect
        </a>
        <h1>
          {out
            ? operator
              ? "Sign out of the console?"
              : "Sign out of your workspace?"
            : operator
              ? "Developer login"
              : "Email sign-in"}
        </h1>
        {out ? (
          <button
            className="btn primary"
            value={operator ? "operator-out" : "out"}
            name="action"
          >
            Sign out
          </button>
        ) : (
          <>
            <p>
              {operator
                ? "Use the verified email assigned to the developer console."
                : "For existing pharmacy accounts registered by email."}
            </p>
            {reason && Object.hasOwn(reasons, reason) && (
              <p role="status">{reasons[reason]}</p>
            )}
            <label className="field">
              Email address
              <input
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                name="email"
              />
            </label>
            {link ? (
              <button
                className="btn primary"
                value={operator ? "operator" : "link"}
                name="action"
              >
                <Mail size={18} />
                Send sign-in link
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
                    autoComplete="current-password"
                  />
                </label>
                <button className="btn primary" value="login" name="action">
                  Sign in
                </button>
              </>
            )}
          </>
        )}
        <a href={out ? (operator ? "/admin" : "/") : operator ? "/" : "/login"}>
          {out ? "Cancel" : operator ? "Back to home" : "Sign in with username"}
        </a>
      </form>
    </main>
  );
}
