import { configured } from "../../lib/platform";
import { demoEnabled } from "../../lib/access";
import Customer from "./customer";
import { EmailForm } from "./email";
export const dynamic = "force-dynamic";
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
  if (action === "email" || action === "out" || reason)
    return <EmailForm out={action === "out"} reason={reason} />;
  return (
    <Customer
      action={
        action === "signup"
          ? "register"
          : action === "reset"
            ? "reset"
            : "login"
      }
    />
  );
}
