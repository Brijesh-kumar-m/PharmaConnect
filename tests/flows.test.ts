import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import { createHmac } from "node:crypto";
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
import { whatsappDigits } from "../lib/whatsapp";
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
  await db.batch([
    [
      "INSERT INTO workspaces VALUES(?,?,1,?)",
      u.id,
      JSON.stringify(seed()),
      "test",
    ],
  ]);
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
it("publishes only an owner's chosen WhatsApp number for that pharmacy", async () => {
  const publicNumber = async () =>
    (await publicPage(db, s.slug))?.profile.whatsapp;
  expect(await publicNumber()).toBeUndefined();
  expect(whatsappDigits("09876543210")).toBe("919876543210");
  expect(whatsappDigits("919876543210")).toBe("919876543210");
  expect(whatsappDigits("+44 20 7946 0123")).toBe("442079460123");
  expect(whatsappDigits("+999123456789")).toBe("");
  for (const whatsapp of [
    "1234",
    "+1 1234567890",
    "9876543210?text=other",
    "0000000000",
  ]) {
    await expect(
      action("profile", { ...s.profile, whatsapp }),
    ).rejects.toThrow();
  }
  await action("profile", {
    ...s.profile,
    phone: "9876543211",
    whatsapp: "+91 98765-43210",
    whatsappEnabled: true,
  });
  await fresh();
  await action("stock", true);
  expect(await publicNumber()).toBeUndefined();
  await fresh();
  await action("publish", true);
  expect(await publicNumber()).toBe("+919876543210");
  await fresh();
  const otherStore = (await workspace(db, u)).stores.find(
    (shop) => shop.id !== s.id,
  )!;
  expect(otherStore.profile.whatsapp).toBeUndefined();
  const getCodes = (user: Actor | null) =>
    handle(new Request("https://example.test/api/qr?store=" + s.id), db, user);
  expect((await getCodes(null)).status).toBe(401);
  expect((await getCodes(other)).status).toBe(404);
  const codes = await (await getCodes(u)).json();
  expect(codes.whatsapp.url).toBe("https://wa.me/919876543210");
  expect(codes.url).toBe("https://example.test/store/" + s.slug);
  await action("profile", { ...s.profile, whatsappEnabled: false });
  await fresh();
  expect(await publicNumber()).toBe("+919876543210");
  await action("publish", true);
  expect(await publicNumber()).toBeUndefined();
  expect((await publicPage(db, s.slug))?.profile.phone).toBe("9876543211");
  await fresh();
  expect(s.profile.whatsapp).toBe("+91 98765-43210");
  expect(s.published!.profile.whatsapp).toBeUndefined();
  expect((await (await getCodes(u)).json()).whatsapp).toBeUndefined();
  await action("members", [{ email: other.email, role: "Staff" }]);
  expect((await getCodes(other)).status).toBe(403);
  expect(
    (await workspace(db, other)).stores[0].profile.whatsapp,
  ).toBeUndefined();
  await fresh();
  await expect(action("qr", true, other)).rejects.toMatchObject({
    status: 403,
  });
  await expect(
    action("profile", { ...s.profile, whatsappEnabled: true }, other),
  ).rejects.toMatchObject({ status: 403 });
  await action("inventory", s.inventory, other);
  expect((await fresh()).profile.whatsapp).toBe("+91 98765-43210");
});
it("keeps the retail and hospital WhatsApp destinations separate through edits", async () => {
  const [retail, hospital] = (await workspace(db, u)).stores;
  const loadStore = async (id: string) =>
    (await workspace(db, u)).stores.find((x) => x.id === id)!;
  const publishStore = async (shop: Store) =>
    action("publish", true, u, await loadStore(shop.id));
  await action(
    "profile",
    { ...retail.profile, whatsappEnabled: true, whatsapp: "+91 90000 00000" },
    u,
    retail,
  );
  await publishStore(retail);
  await action(
    "profile",
    {
      ...hospital.profile,
      licenceExpiry: retail.profile.licenceExpiry,
      pharmacist: "Test",
      registration: "TEST",
      whatsappEnabled: true,
      whatsapp: "+91 80000 00000",
    },
    u,
    hospital,
  );
  await action(
    "inventory",
    retail.inventory.slice(0, 2).map((m) => ({ ...m, brand: "Example" })),
    u,
    await loadStore(hospital.id),
  );
  await publishStore(hospital);
  const view = async (shop: Store) =>
    (await publicPage(db, shop.slug))!.profile.whatsapp;
  expect(await view(retail)).toBe("+919000000000");
  expect(await view(hospital)).toBe("+918000000000");
  const saved = await loadStore(hospital.id);
  await action(
    "profile",
    { ...saved.profile, whatsapp: "+91 70000 00000" },
    u,
    saved,
  );
  await action("stock", true, u, await loadStore(hospital.id));
  expect(await view(hospital)).toBe("+918000000000");
  await publishStore(hospital);
  expect(await view(hospital)).toBe("+917000000000");
  expect(await view(retail)).toBe("+919000000000");
  for (const whatsapp of [undefined, "", "incorrect"]) {
    const current = (await loadStore(hospital.id)).published!;
    const snapshot = project({
      ...current,
      profile: { ...current.profile, whatsapp },
    });
    expect(snapshot.profile).not.toHaveProperty("whatsapp");
  }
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
  await action("request", "Professional");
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
  expect(s.plan).toBe("Professional");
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
import { alerts } from "../lib/pharma";
import { notices } from "../lib/reminders";
it("requires owner first publication and preserves the approved profile on staff stock updates", async () => {
  const draft = (await workspace(db, u)).stores[1];
  const member = [{ email: other.email, role: "Publisher" }];
  await action("members", member, u, draft);
  await expect(
    action("publish", true, other, (await workspace(db, other)).stores[0]),
  ).rejects.toMatchObject({ status: 403 });
  const approved = s.profile.name;
  await action("members", member);
  await fresh();
  await action("profile", { ...s.profile, name: "Unreviewed" });
  await fresh();
  await action("inventory", s.inventory.slice(0, 2), other);
  await fresh();
  await action("publish", true, other);
  await fresh();
  expect((await publicPage(db, s.slug))?.profile.name).toBe(approved);
  expect((await publicPage(db, s.slug))?.items).toHaveLength(2);
  expect(s.profile.name).toBe("Unreviewed");
  await action("publish", true);
  expect((await publicPage(db, s.slug))?.profile.name).toBe("Unreviewed");
});
it("locks published slugs and reserves sample addresses", async () => {
  await expect(action("slug", "example")).rejects.toMatchObject({
    status: 409,
  });
  const draft = (await workspace(db, u)).stores[1];
  for (const slug of ["sample-pharmacy", "api", "two--hyphens"])
    await expect(action("slug", slug, u, draft)).rejects.toThrow();
  await action("slug", "Example-Store", u, draft);
  await action("create", s.profile, other);
  const second = (await workspace(db, other)).stores[0];
  await expect(
    action("slug", "example-store", other, second),
  ).rejects.toMatchObject({ status: 409 });
});
it("shows one retail item for multiple batches and excludes expired quantities", () => {
  const a = s.published!.items[0],
    b = { ...a, batch: "B", id: "b", expiry: "2099-10" };
  a.expiry = "2000-08";
  s.published!.items = [b, a];
  expect(project(s.published!).items).toMatchObject([{ available: true }]);
  b.quantity = 0;
  expect(project(s.published!).items).toMatchObject([{ available: false }]);
});
it("emits review and licence notices on India calendar dates and skips demos", () => {
  const at = Date.parse("2026-12-20T18:31:00Z");
  s.published!.date = new Date(at).toISOString();
  s.profile.licenceExpiry = "2026-12-28";
  expect(notices(s, u.email, at + 5 * 86400000)).toEqual([]);
  s.id = "real-tenant";
  for (const [i, kind] of [
    "upcoming",
    "tomorrow",
    "due",
    "overdue",
  ].entries()) {
    const day = at + (5 + i) * 86400000;
    expect(alerts(s, day)[0].kind).toBe(kind);
    expect(notices(s, u.email, day).map((n) => n.kind)).toContain(kind);
  }
  expect(alerts(s, at + 7 * 86400000).map((n) => n.kind)).toContain("expires");
  s.status = "Paused";
  expect(notices(s, u.email, at + 7 * 86400000)).toEqual([]);
});
it("stores only document keys, signs for the owner, cleans replacements and resets review", async () => {
  const files = new Set<string>();
  db.vault = {
    async upload(key) {
      files.add(key);
    },
    async sign(key) {
      if (!files.has(key)) throw Error();
      return "signed:" + key;
    },
    async remove(key) {
      files.delete(key);
    },
  };
  const file = {
    name: "example.pdf",
    content: "data:application/pdf;base64,JVBERi0xLjQK",
  };
  await expect(
    action("document", {
      ...file,
      content: "data:application/pdf;base64,abcd",
    }),
  ).rejects.toThrow();
  await action("document", file);
  await fresh();
  const signed = await readExtra(db, u, ["document", s.id]);
  expect(signed).toContain("signed:" + u.id + "/" + s.id + "/");
  await expect(readExtra(db, other, ["document", s.id])).rejects.toMatchObject({
    status: 403,
  });
  await expect(action("verify", "Reviewed", other)).rejects.toMatchObject({
    status: 403,
  });
  await action("verify", "Reviewed");
  await fresh();
  expect(s.verification).toBe("Reviewed");
  await action("document", file);
  await fresh();
  expect(s.verification).toBe("Pending");
  expect(files.size).toBe(1);
  expect(await readExtra(db, u, ["document", s.id])).not.toBe(signed);
  expect(
    JSON.stringify(sql.prepare("SELECT * FROM pc_documents").all()),
  ).not.toContain("JVBER");
});
it("serves tenant-scoped REST workflows with explicit review and revision checks", async () => {
  const api = (path: string, method = "GET", body?: object, user = u) =>
    handle(
      new Request("https://example.test/api/" + path, {
        method,
        headers: { "content-type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      }),
      db,
      user,
    );
  const write = async (path: string, method: string, body: object) => {
    const r = await api(path, method, {
      store: s.id,
      rev: s.revision,
      ...body,
    });
    expect(r.status, path).toBe(200);
    await fresh();
  };
  expect(
    (await api("inventory?store=" + s.id, "GET", undefined, other)).status,
  ).toBe(404);
  expect((await (await api("pharmacies/current")).json()).id).toBe(s.id);
  expect((await api("inventory", "POST", { store: s.id, rev: 0 })).status).toBe(
    409,
  );
  await write("pharmacies/current", "PATCH", { profile: { name: "New name" } });
  await write("inventory", "POST", { item: { name: "Swabs", quantity: 2 } });
  const item = (await (await api("inventory?q=swab")).json()).items[0];
  expect(item.updatedAt).toBeTruthy();
  await write("inventory/" + item.id, "PATCH", { item: { quantity: 0 } });
  await write("inventory/" + item.id, "DELETE", {});
  await write("inventory/import", "POST", {
    items: [{ name: "New kit", quantity: 5 }],
  });
  expect(
    (await api("stock/publish", "POST", { store: s.id, rev: s.revision }))
      .status,
  ).toBe(400);
  await write("stock/publish", "POST", { confirmed: true });
  expect((await publicPage(db, s.slug))?.profile.name).not.toBe("New name");
  await write("website/publish", "POST", { confirmed: true });
  expect((await publicPage(db, s.slug))?.profile.name).toBe("New name");
  expect((await (await api("qr")).json()).url).toBe(
    "https://example.test/store/" + s.slug,
  );
  expect(
    (await (await api("compliance")).json()).checks.length,
  ).toBeGreaterThan(3);
  expect(
    (await api("pharmacies", "POST", { profile: s.profile }, other)).status,
  ).toBe(200);
});

import {
  professional,
  designList,
  designs,
  displayDesign,
} from "../lib/designs";

it("gives brand new people, including admins, empty workspaces and Basic by default", async () => {
  const freshAdmin = { ...other, admin: true };
  expect((await workspace(db, freshAdmin)).stores).toEqual([]);
  await action(
    "create",
    { ...emptyProfile, name: "Independent Pharmacy", plan: "Professional" },
    freshAdmin,
  );
  const [shop] = (await workspace(db, freshAdmin)).stores;
  expect(shop.plan).toBe("Basic");
  expect(shop.published).toBeNull();
  expect(shop.inventory).toEqual([]);
});
it.each(["Retail", "Hospital"] as const)(
  "enforces four Basic choices and six Professional designs on %s",
  async (type) => {
    const ids = designList(type);
    expect(ids).toHaveLength(10);
    const basic = ids.filter((i) => !designs[i][2]),
      premium = ids.filter((i) => designs[i][2]);
    expect([basic.length, premium.length]).toEqual([4, 6]);
    const profile = { ...emptyProfile, type, name: "Test pharmacy" };
    for (const design of premium)
      await expect(
        action("create", { ...profile, design }, other),
      ).rejects.toMatchObject({ status: 403 });
    await action("create", { ...profile, design: basic[1] }, other);
    const shop = (await workspace(db, other)).stores[0];
    const save = (design: string) =>
      action("profile", { ...shop.profile, design }, other, shop);
    await expect(save(premium[0])).rejects.toMatchObject({ status: 403 });
    await expect(
      save(designList(type === "Hospital" ? "Retail" : "Hospital")[0]),
    ).rejects.toMatchObject({ status: 403 });
    await expect(save("theme-from-body")).rejects.toThrow();
    await action("request", "Professional", other, shop);
    const pending = (await workspace(db, other)).stores[0];
    expect(professional(pending)).toBe(false);
    await expect(action("approve", true, other, pending)).rejects.toMatchObject(
      { status: 403 },
    );
    await action("approve", true, u, pending);
    for (const id of premium) {
      const updated = (await workspace(db, other)).stores[0];
      expect(professional(updated)).toBe(true);
      await action(
        "profile",
        { ...updated.profile, design: id },
        other,
        updated,
      );
    }
    expect((await workspace(db, other)).stores[0].profile.design).toBe(
      premium.at(-1),
    );
  },
);
it("applies approved layouts at publication, preserves drafts on stock updates and downgrades without changing links", async () => {
  await action("profile", { ...s.profile, design: "grove" });
  await fresh();
  expect((await publicPage(db, s.slug))!.profile.design).toBe("local");
  await action("publish", true);
  await fresh();
  expect((await publicPage(db, s.slug))!.profile.design).toBe("grove");
  await action("profile", { ...s.profile, design: "orbit" });
  await fresh();
  await action("stock", true);
  await fresh();
  expect((await publicPage(db, s.slug))!.profile.design).toBe("grove");
  await action("request", "Basic");
  await fresh();
  await action("approve", true);
  await fresh();
  expect((await publicPage(db, s.slug))!.profile.design).toBe("local");
  expect(s.profile.design).toBe("local");
  await expect(
    action("profile", { ...s.profile, design: "orbit" }),
  ).rejects.toMatchObject({ status: 403 });
  expect(JSON.stringify(await publicPage(db, s.slug))).not.toMatch(
    /"plan|requested|payments|planUntil/,
  );
});
it("checks expiration at read time, renews only with approval and handles old records", async () => {
  await action("profile", { ...s.profile, design: "orbit" });
  await fresh();
  await action("publish", true);
  await fresh();
  const old = JSON.parse(
    (
      sql.prepare("select data from pc_pharmacies where id=?").get(s.id) as {
        data: string;
      }
    ).data,
  );
  old.planUntil = "2000-01-01T00:00:00.000Z";
  sql
    .prepare("update pc_pharmacies set data=? where id=?")
    .run(JSON.stringify(old), s.id);
  expect((await publicPage(db, s.slug))!.profile.design).toBe("local");
  await fresh();
  await action("request", "Professional");
  await fresh();
  await expect(action("approve", false)).rejects.toThrow();
  await action("approve", true);
  await fresh();
  expect(professional(s)).toBe(true);
  expect(professional(s, Date.parse(s.planUntil!))).toBe(false);
  expect(displayDesign("Hospital", undefined, false)).toBe("reception");
  expect(professional({ plan: "Professional" })).toBe(false);
  expect(professional({ plan: "Basic", planUntil: s.planUntil })).toBe(false);
});

it("lets an operator without a store handle requests and limits the directory to metadata", async () => {
  const reviewer = { ...actor("operator"), admin: true };
  expect((await workspace(db, reviewer)).stores).toHaveLength(0);
  const getPlatform = (a: Actor | null) =>
    handle(new Request("https://example.test/api/platform"), db, a);
  expect((await getPlatform(null)).status).toBe(401);
  expect((await getPlatform(other)).status).toBe(403);
  await action("request", "Basic");
  await fresh();
  const rows = (await (await getPlatform(reviewer)).json()).result;
  expect(rows).toHaveLength(2);
  const entry = rows.find((r: Store) => r.id === s.id);
  expect(entry).toMatchObject({
    published: s.published?.date,
    requested: "Basic",
    rev: s.revision,
  });
  for (const key of [
    "inventory",
    "members",
    "profile",
    "document",
    "payments",
    "owner",
    "phone",
    "email",
  ])
    expect(entry).not.toHaveProperty(key);
  await expect(
    action("decline", "Missing details", other),
  ).rejects.toMatchObject({ status: 403 });
  await expect(action("decline", "", reviewer)).rejects.toThrow();
  await action("decline", "Provide a counter location", reviewer);
  await expect(action("approve", true, reviewer)).rejects.toMatchObject({
    status: 409,
  });
  await fresh();
  expect(s.requested).toBe("");
  expect(s.declineReason).toBe("Provide a counter location");
  expect(professional(s)).toBe(true);
  expect(JSON.stringify(await publicPage(db, s.slug))).not.toContain(
    "Provide a counter",
  );
  await expect(
    readExtra(db, reviewer, ["replenishment", s.id]),
  ).rejects.toMatchObject({ status: 403 });
});
it("gates notices and service desks on the server, including publication and expiry", async () => {
  const counter = {
    name: "Main",
    location: "West",
    hours: "9 to 5",
    internal: "private",
  };
  const extras = {
    notice: "New hours",
    noticeHi: "नया समय",
    counters: [counter],
  };
  await expect(
    action("create", { ...emptyProfile, name: "Test", ...extras }, other),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    action("profile", { ...s.profile, counters: Array(5).fill(counter) }),
  ).rejects.toThrow();
  await action("profile", { ...s.profile, ...extras });
  await fresh();
  await action("stock", true);
  await fresh();
  expect((await publicPage(db, s.slug))?.profile).not.toHaveProperty("notice");
  await action("publish", true);
  await fresh();
  const published = await publicPage(db, s.slug);
  expect(published?.profile).toMatchObject({
    notice: "New hours",
    noticeHi: "नया समय",
    counters: [{ name: "Main", location: "West", hours: "9 to 5" }],
  });
  expect(JSON.stringify(published)).not.toContain("private");
  const original = JSON.parse(
    (
      sql.prepare("select data from pc_pharmacies where id=?").get(s.id) as {
        data: string;
      }
    ).data,
  );
  original.planUntil = "2020-01-01T00:00:00.000Z";
  sql
    .prepare("update pc_pharmacies set data=? where id=?")
    .run(JSON.stringify(original), s.id);
  await fresh();
  expect(s.profile.notice).toBeUndefined();
  await expect(
    action("profile", { ...s.profile, ...extras }),
  ).rejects.toMatchObject({ status: 403 });
  await expect(readExtra(db, u, ["replenishment", s.id])).rejects.toMatchObject(
    { status: 403 },
  );
  await action("stock", true);
  expect(JSON.stringify(await publicPage(db, s.slug))).not.toMatch(
    /New hours|नया समय|counters/,
  );
});
it("provides the stock report only to the active Professional owner", async () => {
  const get = (actor: Actor | null, id = s.id, n = "10") =>
    handle(
      new Request("https://example.test/api/replenishment/" + id + "/" + n),
      db,
      actor,
    );
  expect((await get(null)).status).toBe(401);
  expect((await get(other)).status).toBe(403);
  expect((await get(u, (await workspace(db, u)).stores[1].id)).status).toBe(
    403,
  );
  expect((await get(u, s.id, "-1")).status).toBe(400);
  await action("members", [{ email: other.email, role: "Publisher" }]);
  expect((await get(other)).status).toBe(403);
  const report = await (await get(u, s.id, "8")).json();
  expect(report.result.threshold).toBe(8);
  expect(
    report.result.low.every((row: { available: number }) => row.available <= 8),
  ).toBe(true);
});
it("combines batches, excludes expired units, protects CSV and handles year boundaries", async () => {
  const { stockReport, reportCSV } = await import("../lib/stock-report");
  const m = { ...s.inventory[0], name: "=Example", quantity: 4 };
  const report = stockReport(
    [
      { ...m, batch: "B", expiry: "2027-01" },
      { ...m, batch: "A", expiry: "2027-02" },
      { ...m, batch: "@C", expiry: "2026-10" },
      { ...m, name: "Other", expiry: "2027-05", quantity: 11 },
    ],
    8,
    "2026-11-30",
  );
  expect(report.low).toHaveLength(1);
  expect(report.low[0].available).toBe(8);
  expect(report.batches.map((b) => [b.batch, b.expired])).toEqual([
    ["@C", true],
    ["B", false],
  ]);
  expect(reportCSV(report)).toContain("'=Example");
  expect(reportCSV(report)).toContain("'@C");
});
it("keeps support replies inside the workspace and exposes only management events to administrators", async () => {
  const reviewer = { ...actor("reviewer"), admin: true };
  await action("support", "Help me check my plan");
  await fresh();
  const value = { id: s.tickets[0].id, reply: "Check your plan tab" };
  await expect(action("resolve", value, other)).rejects.toMatchObject({
    status: 403,
  });
  await action("resolve", value, reviewer);
  await fresh();
  expect(s.tickets[0]).toMatchObject({ reply: value.reply, closed: true });
  expect(JSON.stringify(await publicPage(db, s.slug))).not.toContain(
    value.reply,
  );
  await expect(
    readExtra(db, other, ["platform", "history"]),
  ).rejects.toMatchObject({ status: 403 });
  const log = await readExtra(db, reviewer, ["platform", "history"]);
  expect(log).toEqual([
    { slug: s.slug, event: "resolve", created: expect.any(String) },
  ]);
  await expect(action("resolve", value, reviewer)).rejects.toMatchObject({
    status: 409,
  });
});
it("keeps owner pauses separate from platform suspensions", async () => {
  const reviewer = { ...actor("operator"), admin: true };
  await action("status", "Paused");
  await fresh();
  await expect(action("moderate", "Active", reviewer)).rejects.toMatchObject({
    status: 403,
  });
  await action("status", "Active");
  await fresh();
  await action("moderate", "Paused", reviewer);
  await fresh();
  await expect(action("status", "Active")).rejects.toMatchObject({
    status: 403,
  });
  await action("moderate", "Active", reviewer);
  expect(await publicPage(db, s.slug)).not.toBeNull();
});
it("refuses manual payment recording in personal testing", async () => {
  const mode = process.env.PERSONAL_TEST_ONLY;
  try {
    process.env.PERSONAL_TEST_ONLY = "true";
    await expect(
      action("payment", { ref: "Test", amount: 199 }),
    ).rejects.toMatchObject({ status: 403 });
    await fresh();
    expect(s.payments).toHaveLength(0);
  } finally {
    if (mode === undefined) delete process.env.PERSONAL_TEST_ONLY;
    else process.env.PERSONAL_TEST_ONLY = mode;
  }
});

it("rejects Hospital requests from retail and checks role and eligibility on approval", async () => {
  await expect(action("request", "Hospital")).rejects.toMatchObject({
    status: 403,
  });
  await action(
    "create",
    { ...emptyProfile, name: "Test hospital", type: "Hospital" },
    other,
  );
  const store = async () => (await workspace(db, other)).stores[0];
  const initial = await store();
  await action("request", "Hospital", other, initial);
  const pending = await store();
  expect(pending.plan).toBe("Basic");
  await expect(action("approve", true, other, pending)).rejects.toMatchObject({
    status: 403,
  });
  await expect(
    action(
      "profile",
      { ...pending.profile, type: "Retail", design: "local" },
      other,
      pending,
    ),
  ).rejects.toMatchObject({ status: 403 });
  await action("approve", true, u, pending);
  const current = await store();
  expect(current.plan).toBe("Hospital");
  expect(professional(current)).toBe(true);
  await expect(
    action(
      "profile",
      { ...current.profile, type: "Retail", design: "local" },
      other,
      current,
    ),
  ).rejects.toMatchObject({ status: 403 });
  await action("request", "Hospital", other, current);
  await action("approve", true, u, await store());
  expect(
    Date.parse((await store()).planUntil!) - Date.parse(current.planUntil!),
  ).toBe(30 * 86400000);
});
it("enforces hospital counter capacity on owner saves, public reads, stock-only updates and downgrade", async () => {
  const counters = Array.from({ length: 12 }, (_, i) => ({
    name: "Desk " + i,
    location: "Floor " + i,
    hours: "9-5",
    private: "never share",
  }));
  await action("profile", { ...s.profile, type: "Hospital", design: "rounds" });
  await fresh();
  await expect(
    action("profile", { ...s.profile, counters }),
  ).rejects.toMatchObject({ status: 403 });
  await action("request", "Hospital");
  await fresh();
  await action("approve", true);
  await fresh();
  await expect(
    action("profile", { ...s.profile, counters: [...counters, counters[0]] }),
  ).rejects.toThrow();
  await action("profile", { ...s.profile, counters });
  await fresh();
  await action(
    "inventory",
    s.inventory.map((m) => ({ ...m, brand: "Test", ptr: 10, ptc: 12 })),
  );
  await fresh();
  await action("publish", true);
  await fresh();
  const site = await publicPage(db, s.slug);
  expect(site?.profile.counters).toHaveLength(12);
  expect(site?.profile.counterSearch).toBe(true);
  expect(JSON.stringify(site)).not.toMatch(/never share|planUntil|"plan"/);
  await action("request", "Professional");
  await fresh();
  await action("approve", true);
  await fresh();
  expect(s.profile.counters).toHaveLength(4);
  expect((await publicPage(db, s.slug))?.profile.counters).toHaveLength(4);
  await action("stock", true);
  await fresh();
  const updated = await publicPage(db, s.slug);
  expect(updated?.profile.counterSearch).toBeUndefined();
  expect(updated?.items[0].ptr).toBe(10);
  await action("request", "Hospital");
  await fresh();
  await action("approve", true);
  await fresh();
  expect(s.profile.counters).toHaveLength(12);
  expect((await publicPage(db, s.slug))?.profile.counters).toHaveLength(4);
  await action("request", "Basic");
  await fresh();
  await action("approve", true);
  await fresh();
  expect((await publicPage(db, s.slug))?.profile.counters).toBeUndefined();
  expect((await publicPage(db, s.slug))?.items[0].ptc).toBe(12);
});
it("reserves missing price reports for the active hospital owner and neutralises CSV formulas", async () => {
  const { priceReviewCSV } = await import("../lib/stock-report");
  const get = (actor: Actor | null) =>
    handle(
      new Request("https://example.test/api/price-review/" + s.id),
      db,
      actor,
    );
  expect((await get(null)).status).toBe(401);
  expect((await get(u)).status).toBe(403);
  await action("profile", { ...s.profile, type: "Hospital", design: "atrium" });
  await fresh();
  await action("request", "Hospital");
  await fresh();
  await action("approve", true);
  await fresh();
  await action("members", [{ email: other.email, role: "Publisher" }]);
  await fresh();
  await action("inventory", [
    {
      ...s.inventory[0],
      name: "=Test",
      batch: "@Batch",
      brand: "",
      manufacturer: "",
      ptr: 0,
      ptc: 0,
    },
    { ...s.inventory[1], brand: "Test", ptr: 12, ptc: 14 },
  ]);
  await fresh();
  expect((await get(other)).status).toBe(403);
  const report = (await (await get(u)).json()).result;
  expect(report.total).toBe(2);
  expect(report.rows).toHaveLength(1);
  expect(report.rows[0].missing).toEqual([
    "Brand",
    "Manufacturer",
    "PTR",
    "PTC",
  ]);
  expect(priceReviewCSV(report)).toContain("'=Test");
  expect(priceReviewCSV(report)).toContain("'@Batch");
  await action("request", "Professional");
  await fresh();
  await action("approve", true);
  await fresh();
  expect((await get(u)).status).toBe(403);
});

describe("Razorpay personal test checkout", () => {
  const site = "https://example.test",
    orderId = "order_Test001",
    paymentId = "pay_Test001";
  const digest = (body: string, secret = "synthetic-api-secret") =>
    createHmac("sha256", secret).update(body).digest("hex");
  const call = (
    action: string,
    body: unknown,
    user: Actor | null = u,
    origin = site,
  ) =>
    handle(
      new Request(site + "/api/payments/" + action, {
        method: "POST",
        headers: { "content-type": "application/json", origin },
        body: JSON.stringify(body),
      }),
      db,
      user,
    );
  const create = (plan = "Professional") =>
    call("order", { store: s.id, rev: s.revision, plan });
  const callback = () => ({
    store: s.id,
    orderId,
    paymentId,
    signature: digest(orderId + "|" + paymentId),
  });
  const hookBody = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { id: paymentId, order_id: orderId } } },
  });
  const hook = (
    raw = hookBody,
    signature = digest(hookBody, "synthetic-hook-secret"),
  ) =>
    handle(
      new Request(site + "/api/payments/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-razorpay-signature": signature,
        },
        body: raw,
      }),
      db,
      null,
    );
  const captured = {
    id: paymentId,
    order_id: orderId,
    amount: 39900,
    currency: "INR",
    captured: true,
    status: "captured",
    amount_refunded: 0,
  };
  let provider: ReturnType<typeof vi.fn>,
    payment: Record<string, unknown>,
    attempts: Record<string, unknown>[];
  beforeEach(() => {
    vi.stubEnv("DEMO_ONLY", "false");
    vi.stubEnv("PERSONAL_TEST_ONLY", "true");
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_Synthetic");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "synthetic-api-secret");
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "synthetic-hook-secret");
    payment = { ...captured };
    attempts = [];
    provider = vi.fn(async (url: string, options: RequestInit) => {
      const root = "https://api.razorpay.com/v1/";
      expect(new Headers(options.headers).get("authorization")).toBe(
        "Basic " +
          Buffer.from("rzp_test_Synthetic:synthetic-api-secret").toString(
            "base64",
          ),
      );
      if (url.startsWith(root + "orders?")) {
        expect(options.method).toBe("GET");
        expect(new URL(url).search).toMatch(
          /^\?count=1&receipt=pc_[0-9a-f]{32}$/,
        );
        return Response.json({ entity: "collection", count: 0, items: [] });
      }
      if (url === root + "orders") {
        const data = JSON.parse(String(options.body));
        expect(data).toEqual({
          currency: "INR",
          receipt: expect.stringMatching(/^pc_[a-f0-9]{32}$/),
          amount: expect.any(Number),
          partial_payment: false,
        });
        return Response.json({ id: orderId, status: "created", ...data });
      }
      if (url === root + "payments/" + paymentId) return Response.json(payment);
      if (url === root + "orders/" + orderId + "/payments")
        return Response.json({ items: attempts });
      throw Error("Unexpected provider request");
    });
    vi.stubGlobal("fetch", provider);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  it("rejects outsiders, browser amounts, cross-site requests and live credentials", async () => {
    const input = { store: s.id, plan: "Basic", rev: s.revision };
    expect((await call("order", input, null)).status).toBe(401);
    expect((await call("order", input, { ...other, admin: true })).status).toBe(
      403,
    );
    expect((await call("order", input, { ...u, admin: false })).status).toBe(
      403,
    );
    expect((await call("order", input, u, "https://other.test")).status).toBe(
      403,
    );
    expect((await call("order", { ...input, amount: 1 })).status).toBe(400);
    expect((await create("Hospital")).status).toBe(403);
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_live_Synthetic");
    expect((await create()).status).toBe(403);
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_Synthetic");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "");
    expect((await create()).status).toBe(403);
    expect(provider).not.toHaveBeenCalled();
  });
  it("allows only the tester to check credentials without creating a payment or exposing provider data", async () => {
    expect((await call("connection", {}, null)).status).toBe(401);
    expect((await call("connection", {}, { ...u, admin: false })).status).toBe(
      403,
    );
    expect((await call("connection", {}, u, "https://other.test")).status).toBe(
      403,
    );
    expect((await call("connection", { key: "override" })).status).toBe(400);
    expect(provider).not.toHaveBeenCalled();
    expect(await (await call("connection", {})).json()).toEqual({
      connected: true,
    });
    expect(provider).toHaveBeenCalledTimes(1);
    const after = await fresh();
    expect(after.checkout).toBeUndefined();
    expect(after.payments).toHaveLength(0);
  });
  it("keeps rejected keys and raw gateway errors private", async () => {
    provider.mockResolvedValueOnce(
      Response.json({ error: "synthetic-api-secret" }, { status: 401 }),
    );
    const denied = await call("connection", {});
    expect(denied.status).toBe(503);
    const message = await denied.text();
    expect(message).toContain("Razorpay rejected");
    expect(message).not.toContain("synthetic-api-secret");
    provider.mockResolvedValueOnce(Response.json({}));
    expect((await call("connection", {})).status).toBe(502);
  });
  it("keeps one pending order, verifies server-side and never activates twice", async () => {
    const end = Date.parse(s.planUntil!);
    const init = await (await create()).json();
    expect(init).toEqual({
      key: "rzp_test_Synthetic",
      amount: 39900,
      plan: "Professional",
      currency: "INR",
      orderId,
    });
    expect((await (await create()).json()).orderId).toBe(orderId);
    expect(provider).toHaveBeenCalledTimes(1);
    await fresh();
    expect(s.payments).toHaveLength(0);
    await expect(action("request", "Basic")).rejects.toMatchObject({
      status: 409,
    });
    expect(
      (await call("verify", { ...callback(), signature: "0".repeat(64) }))
        .status,
    ).toBe(400);
    expect(
      (await call("verify", { ...callback(), orderId: "order_Other" })).status,
    ).toBe(404);
    expect(provider).toHaveBeenCalledTimes(1);
    const responses = await Promise.all([call("verify", callback()), hook()]);
    expect(responses.map((r) => r.status)).toEqual([200, 200]);
    expect((await call("verify", callback())).status).toBe(200);
    expect((await hook()).status).toBe(200);
    await fresh();
    expect(s.checkout).toBeUndefined();
    expect(s.payments).toHaveLength(1);
    expect(s.payments[0]).toMatchObject({
      ref: paymentId,
      amount: 399,
      mode: "test",
      orderId,
      plan: "Professional",
    });
    expect(Date.parse(s.planUntil!) - end).toBe(30 * 86400000);
    expect(JSON.stringify(await publicPage(db, s.slug))).not.toMatch(
      /pay_Test|order_Test|checkout|secret/,
    );
    expect(JSON.stringify(await workspace(db, u))).not.toMatch(
      /synthetic-api-secret|synthetic-hook-secret/,
    );
  });
  it.each([
    { amount: 1 },
    { currency: "USD" },
    { order_id: "order_Other" },
    { amount_refunded: 1 },
    { id: "pay_Other" },
  ])("rejects mismatched or refunded captures %j", async (patch) => {
    await create();
    payment = { ...captured, ...patch };
    expect((await call("verify", callback())).ok).toBe(false);
    expect((await fresh()).payments).toHaveLength(0);
  });
  it("authenticates the raw webhook and recovers after the browser closes", async () => {
    await create();
    expect((await hook(hookBody + " ")).status).toBe(400);
    expect((await hook(hookBody, digest(hookBody))).status).toBe(400);
    expect((await hook()).status).toBe(200);
    expect((await fresh()).payments).toHaveLength(1);
  });
  it("allows cancellation only before a pending or captured payment", async () => {
    expect((await (await create("Basic")).json()).amount).toBe(19900);
    const order = { store: s.id, orderId };
    payment = {
      ...captured,
      amount: 19900,
      captured: false,
      status: "authorized",
    };
    attempts = [payment];
    expect((await (await call("verify", callback())).json()).state).toBe(
      "pending",
    );
    expect((await (await call("cancel", order)).json()).state).toBe("pending");
    expect((await fresh()).payments).toHaveLength(0);
    attempts = [{ ...captured, amount: 19900 }];
    expect((await (await call("status", order)).json()).state).toBe("captured");
    expect((await fresh()).plan).toBe("Basic");
    expect(s.payments[0].amount).toBe(199);
  });
  it("covers Hospital capture, eligibility, failure and cancellation", async () => {
    await action("profile", {
      ...s.profile,
      type: "Hospital",
      design: "rounds",
    });
    await fresh();
    expect((await (await create("Hospital")).json()).amount).toBe(79900);
    await fresh();
    await expect(
      action("profile", { ...s.profile, type: "Retail", design: "local" }),
    ).rejects.toMatchObject({ status: 403 });
    payment = { ...captured, amount: 79900, status: "failed", captured: false };
    attempts = [payment];
    expect((await (await call("verify", callback())).json()).state).toBe(
      "failed",
    );
    expect(
      (await (await call("cancel", { store: s.id, orderId })).json()).state,
    ).toBe("cancelled");
    expect((await fresh()).payments).toHaveLength(0);
    expect(s.checkout).toBeUndefined();
  });
  it("never exposes the pending order to staff", async () => {
    await action("members", [{ email: other.email, role: "Staff" }]);
    await fresh();
    await create();
    await fresh();
    expect(s.checkout?.orderId).toBe(orderId);
    const staff = (await workspace(db, other)).stores[0];
    expect(staff.checkout).toBeUndefined();
    expect(
      (
        await call(
          "status",
          { store: s.id, orderId },
          { ...other, admin: true },
        )
      ).status,
    ).toBe(403);
  });
});

describe("Publication readiness for new pharmacies", () => {
  it("identifies missing fields and keeps both the public route and QR closed before confirmation", async () => {
    await action(
      "create",
      {
        ...emptyProfile,
        name: "Synthetic pharmacy",
        owner: "Test owner",
        city: "Test city",
        licence: "SYNTHETIC",
        licenceExpiry: "2099-01-01",
        pharmacist: "Tester",
        registration: "Synthetic",
      },
      other,
    );
    const current = async () => (await workspace(db, other)).stores[0];
    let shop = await current();
    await action("inventory", s.inventory.slice(0, 1), other, shop);
    shop = await current();
    const missing = ready(shop).map((c) => c.detail);
    expect(missing).toEqual([
      "Full address · Phone (10 digits, optional +91)",
      "Pharmacist photo",
    ]);
    expect(ready(shop, true).map((c) => c.detail)).toContain(
      "फार्मासिस्ट की फ़ोटो",
    );
    await expect(action("publish", true, other, shop)).rejects.toThrow(
      /Full address.*Phone.*Pharmacist photo/,
    );
    const request = (path: string, user: Actor | null = null) =>
      handle(new Request("https://example.test/api/" + path), db, user);
    const stock = () => request("public/" + shop.slug + "/stock");
    expect((await stock()).status).toBe(404);
    expect((await request("qr", other)).status).toBe(409);
    const png = new PNG({ width: 1, height: 1 });
    await action(
      "profile",
      {
        ...shop.profile,
        phone: "+91 00000-00000",
        address: "Sample road",
        pharmacistPhoto:
          "data:image/png;base64," + PNG.sync.write(png).toString("base64"),
      },
      other,
      shop,
    );
    shop = await current();
    expect(ready(shop)).toEqual([]);
    await expect(action("publish", false, other, shop)).rejects.toThrow(
      /Confirm/,
    );
    expect((await stock()).status).toBe(404);
    await action("publish", true, other, shop);
    expect((await stock()).status).toBe(200);
    expect((await request("qr", other)).status).toBe(200);
    await action("status", "Paused", other, await current());
    expect((await stock()).status).toBe(404);
    await expect(
      action("publish", true, other, await current()),
    ).rejects.toThrow(/paused/);
    await action("status", "Active", other, await current());
    expect((await stock()).status).toBe(200);
  });
  it("uses the store photo rule and specifies incomplete hospital fields", () => {
    const shop = newStore({
      ...s.profile,
      phone: "00000000000",
      type: "Hospital",
      pharmacistPhoto: "",
    });
    shop.inventory = [{ ...s.inventory[0], brand: "", ptr: 0 }];
    expect(ready(shop).map((c) => c.tab)).toEqual(["pharmacist", "inventory"]);
    shop.rules.photo = false;
    expect(ready(shop).map((c) => c.detail)).toEqual([
      "Incomplete rows (1) · Brand, PTR",
    ]);
    shop.inventory[0].brand = "Test";
    shop.inventory[0].ptr = 2;
    expect(ready(shop)).toEqual([]);
    shop.inventory.push({ ...shop.inventory[0], id: "copy" });
    expect(ready(shop).map((c) => c.detail)).toContain(
      "Resolve duplicate medicines or batches",
    );
  });
});

it("normalizes a one-digit medicine month on save without changing published stock", async () => {
  const snapshot = s.published;
  const example = {
    ...s.inventory[0],
    name: "Test batch",
    strength: "",
    quantity: 50,
    mrp: 130,
    ptr: 56,
    ptc: 55,
    expiry: "2030-6",
  };
  await action("inventory", [example]);
  const saved = await fresh();
  expect(saved.inventory[0]).toMatchObject({ ...example, expiry: "2030-06" });
  expect(saved.published).toEqual(snapshot);
  for (const expiry of [
    "2030-0",
    "2030-00",
    "2030-13",
    "13/2030",
    "2030-6-1",
    "2030-060",
    "2030-",
    "not a month",
  ]) {
    await expect(action("inventory", [{ ...example, expiry }])).rejects.toThrow(
      "valid expiry month",
    );
  }
  expect((await fresh()).inventory[0].expiry).toBe("2030-06");
});
it("accepts optional and unambiguous month formats when importing medicines", () => {
  const rows = [
    ["name", "quantity", "expiry"],
    ["Example", "2", ""],
  ];
  for (const [value, stored] of [
    ["", ""],
    [" 2030-6 ", "2030-06"],
    ["6/2030", "2030-06"],
    ["06/2030", "2030-06"],
    ["2030-12", "2030-12"],
    ["2030-10", "2030-10"],
  ]) {
    rows[1][2] = value;
    expect(preview(rows, mapping(rows[0]), []).items[0].expiry).toBe(stored);
  }
  rows[1][2] = "2030-13";
  expect(preview(rows, mapping(rows[0]), []).errors).toEqual([
    "Row 2 — check expiry",
  ]);
});
