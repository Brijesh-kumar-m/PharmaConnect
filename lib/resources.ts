import { z } from "zod";
import { change, workspace, Failure, type Db, type Actor } from "./service";
import {
  uid,
  requirements,
  alerts,
  emptyMedicine,
  medicineSchema,
  profileSchema,
} from "./pharma";
import { approvedWhatsApp, chatUrl } from "./whatsapp";
import { qrSVG } from "./qr";
import { appOrigin } from "./origin";
export const routes = new Set([
  "pharmacies",
  "inventory",
  "compliance",
  "stock",
  "website",
  "qr",
]);
export async function resource(
  db: Db,
  u: Actor,
  req: Request,
  path: string[],
  body: unknown,
) {
  const url = new URL(req.url),
    method = req.method;
  const vals = z.record(z.unknown()).parse(body ?? {});
  const key = method + " " + path.join("/");
  if (key === "POST pharmacies") {
    const profile = profileSchema.parse(vals.profile ?? vals);
    const id = await change(db, u, { action: "create", value: profile });
    const next = await workspace(db, u);
    return next.stores.find((item) => item.id === id);
  }
  const w = await workspace(db, u);
  const store = vals.store ?? url.searchParams.get("store") ?? w.selected;
  const s = w.stores.find((x) => x.id === store);
  if (!s) throw new Failure("No pharmacy available", 404);
  const rev = s.revision;
  if (key === "GET pharmacies/current")
    return {
      id: s.id,
      slug: s.slug,
      role: s.role,
      profile: s.profile,
      status: s.status,
      rev,
    };
  if (key === "GET inventory") {
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const rows = s.inventory.filter((m) =>
      [m.name, m.strength, m.generic, m.brand, m.batch]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
    const offset = z.coerce
      .number()
      .int()
      .min(0)
      .parse(url.searchParams.get("offset") || 0);
    const limit = z.coerce
      .number()
      .int()
      .min(1)
      .max(3000)
      .parse(url.searchParams.get("limit") || 100);
    return {
      store,
      rev,
      items: rows.slice(offset, offset + limit),
      total: rows.length,
    };
  }
  if (key === "GET compliance")
    return {
      store,
      rev,
      checks: requirements(s),
      rules: s.rules,
      alerts: alerts(s),
    };
  if (key === "GET qr") {
    if (s.role !== "Owner") throw new Failure("Owner access required", 403);
    if (!s.published || s.status !== "Active")
      throw new Failure("Publish first", 409);
    const address = new URL("/store/" + s.slug, appOrigin(req)).href;
    const phone = approvedWhatsApp(s.published.profile);
    const chat = phone && chatUrl(phone);
    return {
      store,
      rev,
      url: address,
      svg: qrSVG(address),
      ...(chat ? { whatsapp: { url: chat, svg: qrSVG(chat) } } : {}),
    };
  }
  if (method === "GET") throw new Failure("Unknown endpoint", 404);
  if (vals.rev !== rev || vals.store !== s.id)
    throw new Failure("Pass the current store ID and revision.", 409);
  let action: string, value: unknown;
  if (key === "PATCH pharmacies/current") {
    action = "profile";
    value = profileSchema.parse({
      ...s.profile,
      ...z.record(z.unknown()).parse(vals.profile),
    });
  } else if (key === "POST inventory") {
    action = "inventory";
    value = [
      ...s.inventory,
      medicineSchema.parse({
        ...emptyMedicine,
        ...z.record(z.unknown()).parse(vals.item),
        id: uid(),
      }),
    ];
  } else if (key === "POST inventory/import") {
    const rows = z
      .array(z.record(z.unknown()))
      .min(1)
      .max(3000)
      .parse(vals.items);
    const imported = rows.map((m) =>
      medicineSchema.parse({ ...emptyMedicine, ...m, id: uid() }),
    );
    action = "inventory";
    value = vals.replace === true ? imported : [...s.inventory, ...imported];
  } else if (
    path[0] === "inventory" &&
    path.length === 2 &&
    ["PATCH", "DELETE"].includes(method)
  ) {
    const item = s.inventory.find((m) => m.id === path[1]);
    if (!item) throw new Failure("Medicine not found", 404);
    action = "inventory";
    value =
      method === "DELETE"
        ? s.inventory.filter((m) => m !== item)
        : s.inventory.map((m) =>
            m === item
              ? {
                  ...item,
                  ...z.record(z.unknown()).parse(vals.item),
                  id: item.id,
                }
              : m,
          );
  } else if (key === "POST website/publish" || key === "POST stock/publish") {
    if (path[0] === "website" && s.role !== "Owner")
      throw new Failure("Owner access required", 403);
    action = path[0] === "website" ? "publish" : "stock";
    value = vals.confirmed;
  } else throw new Failure("Unknown endpoint", 404);
  await change(db, u, { store, rev, action, value });
  return { store, rev: rev + 1, action };
}
