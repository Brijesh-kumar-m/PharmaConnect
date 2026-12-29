import { configured } from "../../lib/platform";
export const dynamic = "force-dynamic";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; action?: string }>;
}) {
  if (!configured)
    return (
      <main className="empty-screen">
        <h1>PharmaConnect demo</h1>
        <p>Real account sign-in is disabled in this demo.</p>
        <a className="btn primary" href="/">
          Explore sample data
        </a>
      </main>
    );
  const { reason, action } = await searchParams;
  if (action === "out")
    return (
      <main className="empty-screen">
        <form method="post" action="/api/auth" className="panel">
          <h2>Sign out of this browser?</h2>
          <button className="btn primary" value="out" name="action">
            Sign out
          </button>
          <a href="/" className="btn outline">
            Go back
          </a>
        </form>
      </main>
    );
  return (
    <main className="empty-screen">
      <form
        action="/api/auth"
        method="post"
        className="panel stack-actions"
        style={{ width: "min(440px,96%)", textAlign: "left" }}
      >
        <h1>PharmaConnect</h1>
        <p>Manage your pharmacy</p>
        {reason && (
          <p role="status">
            {reason === "confirm"
              ? "Check your inbox and confirm your email before signing in."
              : reason === "setup"
                ? "Account service unavailable. Check your Supabase configuration."
                : "Could not continue. Check your credentials or confirm your email."}
          </p>
        )}
        <label className="field">
          Email
          <input type="email" autoComplete="email" required name="email" />
        </label>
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
          Sign in
        </button>
        <button className="btn outline" value="register" name="action">
          Create account
        </button>
        <a href="/">Back to home</a>
      </form>
    </main>
  );
}
