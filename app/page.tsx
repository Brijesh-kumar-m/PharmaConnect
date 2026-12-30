import { demoEnabled } from "../lib/access";
import { Landing } from "./landing";
import { cookies, headers } from "next/headers";
import { baseDomain, configured, cookieName } from "../lib/platform";
import { routeSlug } from "../lib/pharma";
import StorePage from "./store/[slug]/page";
import WorkspaceApp from "./workspace-app";
export const dynamic = "force-dynamic";
export default async function Home() {
  const slug = routeSlug((await headers()).get("host") || "", baseDomain);
  if (!slug && configured && !(await cookies()).has(cookieName))
    return <Landing demoOnly={false} />;
  return slug ? (
    <StorePage params={Promise.resolve({ slug })} />
  ) : configured || demoEnabled ? (
    <WorkspaceApp
      demoOnly={demoEnabled}
      publicOrigin={
        !demoEnabled && process.env.APP_ORIGIN
          ? new URL(process.env.APP_ORIGIN).origin
          : undefined
      }
    />
  ) : (
    <main className="empty-screen">
      <h1>PharmaConnect</h1>
      <p>Workspace setup is incomplete.</p>
    </main>
  );
}
