"use client";
import { use, useEffect, useState } from "react";
import { workspaceSchema, project, type Store } from "../../../lib/pharma";
import { professional } from "../../../lib/designs";
import StoreView from "../../store-view";
export default function Preview({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [store, set] = useState<Store | null | undefined>();
  useEffect(() => {
    try {
      const w = workspaceSchema.parse(
        JSON.parse(localStorage.getItem("pc-demo-v2") || "null"),
      );
      set(
        w.stores.find(
          (s) => s.slug === slug && s.status === "Active" && s.published,
        ) || null,
      );
    } catch {
      set(null);
    }
  }, [slug]);
  if (store === undefined)
    return <main className="empty-screen">Opening preview…</main>;
  return (
    <>
      <div className="demo-line">
        Local demo · Visible in this browser only <a href="/">PharmaConnect</a>
      </div>
      {store?.published ? (
        <StoreView
          slug={slug}
          snapshot={project(
            store.published,
            store.rules.days,
            store.rules.prices,
            professional(store),
            professional(store) && store.plan === "Hospital",
          )}
        />
      ) : (
        <main className="empty-screen">
          Preview unavailable here.{" "}
          <a className="btn primary" href="/store/sample-pharmacy">
            View the public sample
          </a>
        </main>
      )}
    </>
  );
}
