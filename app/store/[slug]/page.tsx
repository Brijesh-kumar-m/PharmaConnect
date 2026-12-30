import { demoEnabled, personalMode } from "../../../lib/access";
import { database, configured } from "../../../lib/platform";
import { publicPage } from "../../../lib/service";
import { project, seed } from "../../../lib/pharma";
import StoreView from "../../store-view";
import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
import { cache } from "react";
const getPage = cache(async (slug: string) =>
  demoEnabled && slug === "sample-pharmacy"
    ? project(seed().stores[0].published!)
    : configured
      ? await publicPage(database(), slug)
      : null,
);
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await getPage(slug);
  return {
    title: page
      ? page.profile.name + " | Medicine availability"
      : "Pharmacy unavailable",
    description: page
      ? "View pharmacy hours and published medicine availability in " +
        page.profile.city +
        "."
      : "Pharmacy information",
    robots: {
      index:
        !personalMode() &&
        !!page &&
        !slug.includes("demo") &&
        slug !== "sample-pharmacy",
      follow: true,
    },
  };
}
export default async function StorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await getPage(slug);
  if (!page) return notFound();
  return (
    <StoreView
      snapshot={page}
      websiteUrl={
        !demoEnabled && process.env.APP_ORIGIN
          ? new URL("/store/" + slug, process.env.APP_ORIGIN).href
          : undefined
      }
      slug={slug === "sample-pharmacy" ? "sharma-medical-demo" : slug}
    />
  );
}
