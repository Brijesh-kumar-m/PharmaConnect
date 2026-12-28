import { it, expect, beforeEach, afterEach } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import {
  workspace,
  publicPage,
  change,
  readExtra,
  type Actor,
  type Db,
} from "../lib/service";
import { handle } from "../lib/routes";
import {
  ready,
  seed,
  newStore,
  duplicate,
  emptyProfile,
  findStock,
  routeSlug,
  project,
  parseCSV,
  toCSV,
  type Store,
  requirements,
} from "../lib/pharma";
import {
  preview,
  templateData,
  mapping,
  normalize,
  validateBook,
} from "../lib/imports";
import read from "read-excel-file/node";
import write from "write-excel-file/node";
import { qrPNG, qrSVG } from "../lib/qr";
import jsqr from "jsqr";
const { PNG } = createRequire(import.meta.url)("pngjs");
const actor = (id: string): Actor => ({
  id,
  name: id,
  email: id + "@example.test",
  admin: false,
});
const u = { ...actor("admin"), admin: true },
  other = actor("other");
let db: Db, sql: DatabaseSync, s: Store;
const action = (action: string, value: unknown, user = u, store = s) =>
  change(db, user, { action, store: store.id, rev: store.revision, value });
const fresh = async () => (s = (await workspace(db, u)).stores[0]);
beforeEach(async () => {
  sql = new DatabaseSync(":memory:");
  for (const f of readdirSync("drizzle")
    .sort()
    .filter((f) => f.endsWith(".sql")))
    sql.exec(readFileSync("drizzle/" + f, "utf8"));
  db = {
    async all<T>([q, ...v]: import("../lib/service").Query) {
      return sql.prepare(q).all(...v) as T[];
    },
    async batch(rows) {
      sql.exec("BEGIN");
      try {
        const out = rows.map(([q, ...v]) =>
          Number(sql.prepare(q).run(...v).changes),
        );
        sql.exec("COMMIT");
        return out;
      } catch (e) {
        sql.exec("ROLLBACK");
        throw e;
      }
    },
  };
  await fresh();
});
afterEach(() => sql.close());
it("isolates owner accounts and initializes only once", async () => {
  expect((await workspace(db, other)).stores).toHaveLength(0);
  expect((await workspace(db, u)).stores).toHaveLength(2);
});
it("migrates the previous workspace without changing its URLs", async () => {
  let a = newStore({ ...emptyProfile, name: "Legacy" });
  await db.batch([
    [
      "INSERT INTO workspaces VALUES(?,?,1,?)",
      other.id,
      JSON.stringify({ selected: a.id, language: "hi", stores: [a] }),
      "today",
    ],
  ]);
  expect((await workspace(db, other)).stores[0].slug).toBe(a.slug);
});
it("creates separate stores with unique links even if the names match", async () => {
  await workspace(db, other);
  for (let i = 0; i < 2; i++) await action("create", s.profile, other);
  const w = await workspace(db, other);
  expect(new Set(w.stores.map((s) => s.slug)).size).toBe(2);
  expect(await publicPage(db, w.stores[0].slug)).toBeNull();
});
it("rejects other tenants and protects private archives and docs", async () => {
  await expect(action("inventory", [], other)).rejects.toMatchObject({
    status: 403,
  });
  for (const p of ["versions", "document", "audit", "platform"])
    await expect(readExtra(db, other, [p, s.id])).rejects.toMatchObject({
      status: 403,
    });
});
it("exposes only retail information and no batch or trade data", async () => {
  const p = await publicPage(db, s.slug);
  expect(JSON.stringify(p)).not.toMatch(
    /"(id|owner|ptr|ptc|mrp|expiry|quantity|batch|licenceExpiry|members|document)"/,
  );
});
it("uses separate drafts, immutable history and human-reviewed publication", async () => {
  const prior = s.published!.id;
  await action("inventory", s.inventory.slice(0, 3));
  await fresh();
  expect((await publicPage(db, s.slug))?.items).toHaveLength(12);
  await expect(action("publish", false)).rejects.toThrow();
  await action("publish", true);
  expect((await publicPage(db, s.slug))?.items).toHaveLength(3);
  expect(
    JSON.parse((await readExtra(db, u, ["versions", s.id, prior])) as string)
      .items,
  ).toHaveLength(12);
});
it("prevents lost updates", async () => {
  await action("inventory", []);
  await expect(action("publish", true)).rejects.toMatchObject({ status: 409 });
  expect((await fresh()).inventory).toEqual([]);
});
it("honours role changes immediately", async () => {
  for (const role of ["Viewer", "Staff", "Publisher"]) {
    await action("members", [{ email: other.email, role }]);
    await fresh();
    expect((await workspace(db, other)).stores[0].role).toBe(role);
    await expect(action("profile", s.profile, other)).rejects.toThrow();
    if (role === "Viewer")
      await expect(action("inventory", [], other)).rejects.toThrow();
    else {
      await action("inventory", s.inventory, other);
      await fresh();
    }
    if (role !== "Publisher")
      await expect(action("publish", true, other)).rejects.toThrow();
    else {
      await action("publish", true, other);
      await fresh();
    }
  }
  await action("members", []);
  expect((await workspace(db, other)).stores).toEqual([]);
});
it("keeps licence uploads private", async () => {
  await action("document", {
    name: "a.pdf",
    content: "data:application/pdf;base64,JVBERi0xLjQK",
  });
  expect(await readExtra(db, u, ["document", s.id])).toContain("JVBER");
  expect(JSON.stringify(await publicPage(db, s.slug))).not.toContain("JVBER");
});
it("rejects incomplete, expired licences and future policy dates", async () => {
  await action("profile", { ...s.profile, licenceExpiry: "2018-01-01" });
  await fresh();
  await expect(action("publish", true)).rejects.toThrow();
  await expect(
    action("rules", { ...s.rules, date: "2099-01-01" }),
  ).rejects.toThrow();
});
it("allows disabling a listing", async () => {
  await action("moderate", "Paused");
  expect(await publicPage(db, s.slug)).toBeNull();
});
it("evaluates hospital disclosures separately", () => {
  s.profile.type = "Hospital";
  s.inventory[0].ptr = 0;
  expect(ready(s).some((c) => c.label.includes("Hospital"))).toBe(true);
  s.published!.profile.type = "Hospital";
  expect(project(s.published!).items[0].ptr).toBe(23);
  expect(project(s.published!, 7, false).items[0].ptr).toBeUndefined();
});
it("suppresses expired stock and supports multi-word search", () => {
  s.published!.items[0].expiry = "2000-01";
  const p = project(s.published!);
  expect(findStock(p.items, "500 Para", false, "Tablet")).toHaveLength(1);
  expect(findStock(p.items, "para", true, "")).toHaveLength(0);
});
it("validates row count and 3000-row save", async () => {
  const list = Array.from({ length: 3000 }, (_, i) => ({
    ...s.inventory[0],
    id: String(i),
    name: "m" + i,
  }));
  await action("inventory", list);
  expect((await fresh()).inventory).toHaveLength(3000);
  await expect(action("inventory", [...list, list[0]])).rejects.toThrow();
});
it("rejects duplicate medicines and negative quantities", async () => {
  expect(duplicate([s.inventory[0], { ...s.inventory[0], id: "z" }])).toBe(
    true,
  );
  await expect(
    action("inventory", [{ ...s.inventory[0], quantity: -1 }]),
  ).rejects.toThrow();
});
it("round trips an actual Excel workbook", async () => {
  let bytes = await write(templateData(), { buffer: true });
  validateBook(bytes);
  const rows = normalize(await read(bytes));
  const r = preview(rows, mapping(rows[0]), []);
  expect(r.errors).toEqual([]);
  expect(r.items[0]).toMatchObject({
    name: "Sample medicine",
    quantity: 20,
    batch: "A01",
  });
});
it("validates CSV mapping, quantities and date format", () => {
  let rows = parseCSV(
    'Qty,Medicine name,Expiry date\r\n7,"Example, 1",08/2029',
  );
  expect(preview(rows, mapping(rows[0]), []).items[0].expiry).toBe("2029-08");
  rows[1][0] = "";
  expect(preview(rows, mapping(rows[0]), []).errors.length).toBe(1);
});
it("escapes formulas in downloaded CSV", () =>
  expect(toCSV([{ ...s.inventory[0], name: "=1+1" }])).toContain("'=1+1"));
it("keeps review due until a real review", () => {
  s.published!.date = new Date(Date.now() - 8 * 86400000).toISOString();
  expect(requirements(s).filter((r) => r.tab === "compliance")[0].done).toBe(
    false,
  );
});
it("records plans, payments, support, and audit", async () => {
  await action("request", "Hospital");
  await fresh();
  await action("approve", true);
  await fresh();
  await action("payment", { amount: 12, ref: "ABC" });
  await fresh();
  await action("support", "Example");
  await fresh();
  await action("resolve", s.tickets[0].id);
  await fresh();
  expect(s.payments).toHaveLength(1);
  expect(s.tickets[0].closed).toBe(true);
  expect(s.plan).toBe("Hospital");
  expect(await readExtra(db, u, ["audit", s.id])).toHaveLength(6);
});
it("routes configured subdomains only", () => {
  expect(routeSlug("shop.example.in", "example.in")).toBe("shop");
  expect(routeSlug("shop.example.in.example", "example.in")).toBe("");
});
it("rejects anonymous workspace changes, stale API and cross-origin forms", async () => {
  const req = (o: RequestInit = {}) =>
    new Request("https://example.test/api/workspace", o);
  expect((await handle(req(), db, null)).status).toBe(401);
  expect((await handle(req({ method: "PUT" }), db, u)).status).toBe(405);
  expect(
    (
      await handle(
        req({ method: "POST", headers: { origin: "https://other.test" } }),
        db,
        u,
      )
    ).status,
  ).toBe(403);
});
it("preserves the public API split and reports a missing store", async () => {
  for (const slug of [s.slug, "missing"]) {
    const response = await handle(
      new Request("https://example.test/api/public/" + slug + "/stock"),
      db,
      null,
    );
    expect(response.status).toBe(slug === "missing" ? 404 : 200);
  }
});
it("saves with the authenticated API and throttles frequent writes", async () => {
  const send = () =>
    handle(
      new Request("https://example.test/api/workspace", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "language", value: "hi" }),
      }),
      db,
      u,
    );
  expect((await send()).status).toBe(200);
  expect((await workspace(db, u)).language).toBe("hi");
  await db.batch([
    ["UPDATE pc_limits SET hits=50,minute=?", Math.floor(Date.now() / 60000)],
  ]);
  expect((await send()).status).toBe(429);
});
it.each([
  "https://example.test/store/sharma",
  "https://example.test/store/" + "a".repeat(150),
])("decodes a generated QR for %s", async (url) => {
  const png = PNG.sync.read(
    Buffer.from((await qrPNG(url)).split(",")[1], "base64"),
  );
  expect(
    jsqr(new Uint8ClampedArray(png.data), png.width, png.height)?.data,
  ).toBe(url);
  expect(qrSVG(url)).toMatch(/^<svg/);
});
