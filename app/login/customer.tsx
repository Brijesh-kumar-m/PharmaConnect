"use client";
import { useState, type FormEvent } from "react";
import { ArrowRight, Copy, KeyRound, Plus } from "lucide-react";
const messages: Record<string, string> = {
  format:
    "Choose a different username. Start with a letter and use 4–32 letters, numbers or underscores.",
  password:
    "Choose a password of 12–256 characters that differs from your username.",
  taken: "That username is already taken. Choose another one.",
  invalid: "Check your username and password and try again.",
  limit: "Too many attempts. Please try again in 10 minutes.",
  setup: "We couldn’t connect to your account. Please try again.",
  origin: "Open the main PharmaConnect website and try again.",
};
export default function Customer({
  action,
}: {
  action: "register" | "login" | "reset";
}) {
  const signup = action === "register",
    reset = action === "reset",
    login = action === "login";
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [code, setCode] = useState(""),
    [copied, setCopied] = useState(false),
    [username, setUsername] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || code) return;
    const form = e.currentTarget,
      data = new FormData(form);
    const name = String(data.get("username")).trim().toLowerCase();
    if (!login && data.get("password") !== data.get("confirm")) {
      setError("The passwords don’t match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/customer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          username: name,
          password: data.get("password"),
          ...(reset ? { recovery: data.get("recovery") } : {}),
        }),
        cache: "no-store",
      });
      const result = await r.json();
      if (!r.ok || !result.ok) {
        setError(
          reset && result.error === "invalid"
            ? "Check your username and recovery code. Each code works only once."
            : messages[result.error] || messages.setup,
        );
        return;
      }
      form.reset();
      if (result.recovery) {
        setUsername(name);
        setCode(result.recovery);
        return;
      }
      window.location.replace("/");
    } catch {
      setError(messages.setup);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="pc-login">
      <form onSubmit={submit} method="post">
        <a href="/" className="shop-logo">
          <span>
            <Plus strokeWidth={5} />
          </span>{" "}
          PharmaConnect
        </a>
        {code ? (
          <>
            <KeyRound size={28} color="#007667" />
            <h1>Save your recovery code</h1>
            <p>
              Keep this code in a password manager with your username{" "}
              <strong>{username}</strong>. You’ll need both to reset your
              password. This code is shown only once.
            </p>
            <code className="pc-recovery">{code}</code>
            <button
              type="button"
              className="btn outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(code);
                  setCopied(true);
                } catch {
                  setError("Select the code above and copy it manually.");
                }
              }}
            >
              <Copy size={16} />
              {copied ? "Copied" : "Copy recovery code"}
            </button>
            <button
              type="button"
              onClick={() => {
                setCode("");
                window.location.replace("/");
              }}
              className="btn primary"
            >
              I’ve saved it · Continue <ArrowRight size={17} />
            </button>
          </>
        ) : (
          <>
            <header>
              <h1>
                {signup
                  ? "Create your account"
                  : reset
                    ? "Reset password"
                    : "Welcome back"}
              </h1>
              <p>
                {signup
                  ? "Set up your retail or hospital pharmacy. Use sample details while testing."
                  : reset
                    ? "Your single-use recovery code lets you choose a new password and signs you out on other devices."
                    : "Sign in to manage your pharmacy website."}
              </p>
            </header>
            <label className="field">
              Username
              <input
                name="username"
                autoCapitalize="none"
                autoComplete="username"
                placeholder="e.g. my_pharmacy"
                pattern="[A-Za-z][A-Za-z0-9_]{3,31}"
                title="Use 4–32 letters, numbers or underscores, starting with a letter."
                minLength={4}
                maxLength={32}
                required
              />
              {signup && (
                <small>
                  Use 4–32 letters, numbers or underscores. Start with a letter.
                </small>
              )}
            </label>
            {reset && (
              <label className="field">
                Recovery code
                <input
                  type="password"
                  name="recovery"
                  autoComplete="off"
                  required
                  maxLength={64}
                />
              </label>
            )}
            <label className="field">
              {reset ? "New password" : "Password"}
              <input
                name="password"
                type="password"
                autoComplete={login ? "current-password" : "new-password"}
                placeholder={
                  login ? "Enter your password" : "At least 12 characters"
                }
                required
                minLength={12}
                maxLength={256}
              />
            </label>
            {!login && (
              <label className="field">
                Confirm password
                <input
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  maxLength={256}
                />
              </label>
            )}
            {login && (
              <a className="pc-help" href="/login?action=reset">
                Forgot password?
              </a>
            )}
            <button disabled={busy} type="submit" className="btn primary">
              {busy
                ? "Please wait…"
                : signup
                  ? "Create account"
                  : reset
                    ? "Reset password"
                    : "Sign in"}
              <ArrowRight size={17} />
            </button>
            {login ? (
              <>
                <p className="pc-switch">
                  New to PharmaConnect? <a href="/signup">Create account</a>
                </p>
                <a className="pc-secondary" href="/login?action=email">
                  Sign in with an existing email account
                </a>
              </>
            ) : (
              <a href="/login">Back to sign in</a>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}
