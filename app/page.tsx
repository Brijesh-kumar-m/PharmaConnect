import { headers } from "next/headers";
import { baseDomain, configured } from "../lib/platform";
import { routeSlug } from "../lib/pharma";
import StorePage from "./store/[slug]/page";
import WorkspaceApp from "./workspace-app";
export const dynamic = "force-dynamic";
export default async function Home() {
  const slug = routeSlug((await headers()).get("host") || "", baseDomain);
  return slug ? (
    <StorePage params={Promise.resolve({ slug })} />
  ) : (
    <WorkspaceApp demoOnly={!configured} />
  );
}
