import {
  paymentSetup,
  orderId,
  paymentId,
  createOrder,
  checkoutInfo,
  checkSignature,
  fetchPayment,
  checkOrder,
  checkConnection,
  webhookPayment,
  type TestOrder,
} from "./razorpay";
import { personalMode } from "./access";
import { priceReview, stockReport } from "./stock-report";
import { z } from "zod";
import {
  uid,
  project,
  profileSchema,
  slugSchema,
  newStore,
  storeSchema,
  medicineSchema,
  duplicate,
  ruleSchema,
  roleSchema,
  memberIdentity,
  ready,
  requirements,
  publish,
  validDate,
  ist,
  type Store,
  type Workspace,
} from "./pharma";
import {
  activePlan,
  rates,
  type Plan,
  counterLimits,
  plans,
  available,
  displayDesign,
  professional,
  subscriptionDays,
} from "./designs";
export type Query = [string, ...(string | number | null)[]];
export interface FileVault {
  upload(path: string, content: string): Promise<void>;
  sign(path: string, downloadName: string): Promise<string>;
  remove(path: string): Promise<void>;
}
export interface Db {
  vault?: FileVault;
  all<T>(q: Query): Promise<T[]>;
  batch(rows: Query[]): Promise<number[]>;
}
export type Actor = {
  id: string;
  email: string;
  name: string;
  admin: boolean;
  tester?: boolean;
};
export class Failure extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
const deny = () => {
  throw new Failure("Access denied", 403);
};
const one = async <T>(db: Db, q: Query) => (await db.all<T>(q))[0];
const json = (s: unknown) => {
  let j = JSON.stringify(s);
  if (new TextEncoder().encode(j).byteLength > 1800000)
    throw new Failure("Data is too large. Reduce long fields or image size.");
  return j;
};
const now = () => new Date().toISOString();
const id = z.string().min(1).max(250);
const inventorySchema = z.array(medicineSchema).max(3000);
type RecordRow = {
  id: string;
  owner: string;
  rev: number;
  data: string;
  role: Store["role"] | null;
  snapshot: string | null;
};
function meta(s: Store) {
  const { inventory, published, role, revision, ...rest } = s;
  return json(rest);
}
function extras(s: Store, u: Actor, action: string, stamp: string): Query[] {
  // Bind every secondary write to the winning optimistic update, inside the same transaction.
  const guard =
    " WHERE EXISTS (SELECT 1 FROM pc_pharmacies WHERE id=? AND stamp=?)";
  const queries: Query[] = [];
  const add = (sql: string, ...v: (string | number)[]) =>
    queries.push([sql + guard, ...v, s.id, stamp]);
  const clear = (table: string) =>
    queries.push([
      "DELETE FROM " +
        table +
        " WHERE store=? AND EXISTS(SELECT 1 FROM pc_pharmacies WHERE id=? AND stamp=?)",
      s.id,
      s.id,
      stamp,
    ]);
  if (["inventory", "migrate"].includes(action)) {
    clear("pc_inventory");
    if (s.inventory.length)
      add(
        "INSERT INTO pc_inventory(store,id,data) SELECT ?,json_extract(value,'$.id'),value FROM json_each(?)",
        s.id,
        json(s.inventory),
      );
  }
  if (s.published && ["publish", "stock", "migrate"].includes(action))
    add(
      "INSERT INTO pc_versions(id,store,data,reviewer,published) SELECT ?,?,?,?,?",
      s.published.id,
      s.id,
      json({
        ...s.published,
        rules: s.rules,
        checks: requirements({
          ...s,
          profile: s.published.profile,
          inventory: s.published.items,
        }),
      }),
      u.id,
      s.published.date,
    );
  if (action === "members") {
    clear("pc_members");
    for (const m of s.members)
      add(
        "INSERT INTO pc_members(store,email,role) SELECT ?,?,?",
        s.id,
        m.email,
        m.role,
      );
  }
  add(
    "INSERT INTO pc_audit(id,store,actor,event,created) SELECT ?,?,?,?,?",
    uid(),
    s.id,
    u.id,
    action,
    now(),
  );
  return queries;
}
function insert(s: Store, u: Actor, migrate = false): Query[] {
  const stamp = uid();
  return [
    [
      "INSERT INTO pc_pharmacies(id,owner,slug,data,rev,stamp,live,active) VALUES(?,?,?,?,1,?,?,?) ON CONFLICT(id) DO NOTHING",
      s.id,
      u.id,
      s.slug,
      meta(s),
      stamp,
      s.published?.id ?? null,
      +(s.status === "Active"),
    ],
    ...extras(s, u, migrate ? "migrate" : "create", stamp),
  ];
}
async function bootstrap(db: Db, u: Actor) {
  if (await one(db, ["SELECT id FROM pc_accounts WHERE id=?", u.id])) return;
  const prev = await one<{ data: string }>(db, [
    "SELECT data FROM workspaces WHERE owner_id=?",
    u.id,
  ]);
  const w: Workspace = prev
    ? JSON.parse(prev.data)
    : { language: "en", stores: [], selected: "" };
  const rows: Query[] = [
    [
      "INSERT INTO pc_accounts(id,lang,selected) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING",
      u.id,
      w.language,
      w.selected,
    ],
  ];
  for (const raw of w.stores) {
    // Older uploads accepted MM/YYYY dates and arbitrary text. Keep the original
    // workspace intact and quarantine unparseable expiry values as unavailable.
    for (const m of [...raw.inventory, ...(raw.published?.items || [])]) {
      if (!m.expiry) continue;
      const date = m.expiry
        .trim()
        .replace(/^(\d{2})\/(\d{4})$/, "$2-$1")
        .slice(0, 7);
      if (/^\d{4}-(0[1-9]|1[0-2])$/.test(date)) m.expiry = date;
      else {
        m.quantity = 0;
        m.expiry = "";
      }
    }
    for (const p of [raw.profile, raw.published?.profile]) {
      if (
        p &&
        !profileSchema.shape.pharmacistPhoto.safeParse(p.pharmacistPhoto)
          .success
      )
        p.pharmacistPhoto = "";
    }
    const s = storeSchema.parse(raw);
    rows.push(...insert(s, u, true));
  }
  await db.batch(rows);
}
const joins =
  " FROM pc_pharmacies p LEFT JOIN pc_members m ON m.store=p.id AND m.email=? LEFT JOIN pc_versions v ON v.id=p.live AND v.store=p.id ";
const columns = "SELECT p.id,p.owner,p.rev,p.data,m.role,v.data AS snapshot";
async function hydrate(db: Db, row: RecordRow, u: Actor, privileged = false) {
  const role = row.owner === u.id ? "Owner" : row.role;
  if (!role && !privileged) deny();
  const s: Store = {
    ...JSON.parse(row.data),
    role: role || "Viewer",
    revision: row.rev,
    inventory: [],
    published: row.snapshot ? JSON.parse(row.snapshot) : null,
  };
  s.profile.design = displayDesign(
    s.profile.type,
    s.profile.design,
    professional(s),
  );
  if (s.published)
    s.published.profile.design = displayDesign(
      s.published.profile.type,
      s.published.profile.design,
      professional(s),
    );
  if (activePlan(s) === "Professional") {
    for (const p of [s.profile, s.published?.profile])
      if (p?.counters)
        p.counters = p.counters.slice(0, counterLimits.Professional);
  }
  if (!professional(s)) {
    for (const p of [s.profile, s.published?.profile])
      if (p) {
        delete p.notice;
        delete p.noticeHi;
        delete p.counters;
      }
  }
  if (!privileged)
    s.inventory = (
      await db.all<{ data: string }>([
        "SELECT data FROM pc_inventory WHERE store=? ORDER BY rowid",
        row.id,
      ])
    ).map((r) => JSON.parse(r.data));
  if (!privileged && role !== "Owner") {
    delete s.profile.whatsapp;
    delete s.profile.whatsappEnabled;
    s.document = "";
    s.members = [];
    s.notes = "";
    s.payments = [];
    delete s.checkout;
    s.tickets = [];
  }
  return s;
}
export async function workspace(db: Db, u: Actor) {
  await bootstrap(db, u);
  const prefs = await one<{ lang: "en" | "hi"; selected: string }>(db, [
    "SELECT lang,selected FROM pc_accounts WHERE id=?",
    u.id,
  ]);
  const rows = await db.all<RecordRow>([
    columns +
      joins +
      "WHERE p.owner=? OR m.role IS NOT NULL ORDER BY CASE WHEN p.id='demo-sharma' THEN 0 ELSE 1 END,p.id",
    u.email,
    u.id,
  ]);
  let stores: Store[] = [];
  for (const r of rows) stores.push(await hydrate(db, r, u));
  return {
    stores,
    language: prefs.lang,
    selected: stores.some((s) => s.id === prefs.selected)
      ? prefs.selected
      : stores[0]?.id || "",
  };
}
export async function publicPage(db: Db, slug: string) {
  const row = await one<{ data: string; current_data: string }>(db, [
    "SELECT v.data,p.data AS current_data FROM pc_pharmacies p JOIN pc_versions v ON p.live=v.id AND v.store=p.id WHERE p.slug=? AND p.active=1",
    slug,
  ]);
  if (!row) return null;
  const snapshot = JSON.parse(row.data);
  const current = JSON.parse(row.current_data);
  const rules = current.rules || snapshot.rules;
  return project(
    snapshot,
    rules.days,
    snapshot.rules.prices && rules.prices,
    professional(current),
    activePlan(current) === "Hospital",
  );
}
function checkDesign(s: Store) {
  const plan = activePlan(s);
  if ((s.profile.counters?.length ?? 0) > counterLimits[plan])
    throw new Failure(
      "This plan allows up to " + counterLimits[plan] + " service counters.",
      403,
    );
  if (
    !professional(s) &&
    (s.profile.notice || s.profile.noticeHi || s.profile.counters?.length)
  )
    throw new Failure(
      "Visitor notices and service directories require Professional.",
      403,
    );
  if (!available(s.profile.type, s.profile.design, professional(s)))
    throw new Failure(
      "Choose a layout for this pharmacy type and active plan.",
      403,
    );
}
export const platformActions = [
  "rules",
  "payment",
  "resolve",
  "decline",
  "approve",
  "moderate",
  "verify",
];
export async function change(db: Db, u: Actor, raw: unknown) {
  const b = z
    .object({
      action: id,
      store: z.string().max(250).optional(),
      rev: z.number().int().optional(),
      value: z.unknown(),
    })
    .parse(raw);
  const { value, action } = b;
  if (action === "create" || action === "language") await bootstrap(db, u);
  if (action === "language") {
    await db.batch([
      [
        "UPDATE pc_accounts SET lang=? WHERE id=?",
        z.enum(["en", "hi"]).parse(value),
        u.id,
      ],
    ]);
    return;
  }
  if (action === "create") {
    const s = newStore(profileSchema.parse(value));
    checkDesign(s);
    const count = await one<{ n: number }>(db, [
      "SELECT count(*) AS n FROM pc_pharmacies WHERE owner=?",
      u.id,
    ]);
    if (Number(count.n) >= 50) throw new Failure("Store limit reached");
    await db.batch([
      ...insert(s, u),
      ["UPDATE pc_accounts SET selected=? WHERE id=?", s.id, u.id],
    ]);
    return s.id;
  }
  const row = await one<RecordRow>(db, [
    columns + joins + "WHERE p.id=?",
    u.email,
    id.parse(b.store),
  ]);
  if (!row) throw new Failure("Store not found", 404);
  const privileged = platformActions.includes(action);
  if (privileged && !u.admin) deny();
  const s = await hydrate(db, row, u, privileged);
  if (action === "select") {
    await db.batch([
      ["UPDATE pc_accounts SET selected=? WHERE id=?", s.id, u.id],
    ]);
    return;
  }
  if (b.rev !== row.rev)
    throw new Failure("Store changed. Reload before saving.", 409);
  if (!privileged && s.role !== "Owner") {
    if (
      !(
        (action === "inventory" &&
          (s.role === "Staff" || s.role === "Publisher")) ||
        (["publish", "stock"].includes(action) && s.role === "Publisher")
      )
    )
      deny();
    // Do not erase fields withheld from the staff workspace.
    Object.assign(s, JSON.parse(row.data), {
      role: row.role,
      revision: row.rev,
    });
  }
  if (s.checkout && ["request", "approve"].includes(action))
    throw new Failure("Finish or cancel the open test checkout first.", 409);
  const stamp = uid();
  const more: Query[] = [];
  let upload: { path: string; content: string; old?: string } | undefined;
  switch (action) {
    case "verify":
      s.verification = storeSchema.shape.verification.parse(value);
      break;
    case "slug": {
      if (s.published)
        throw new Failure("A published QR address is permanent.", 409);
      const slug = slugSchema.parse(value);
      if (
        await one(db, [
          "SELECT id FROM pc_pharmacies WHERE slug=? AND id<>?",
          slug,
          s.id,
        ])
      )
        throw new Failure("Address already in use", 409);
      s.slug = slug;
      break;
    }
    case "profile":
      s.profile = profileSchema.parse(value);
      if (
        s.profile.type !== "Hospital" &&
        (activePlan(s) === "Hospital" ||
          s.requested === "Hospital" ||
          s.checkout?.plan === "Hospital")
      )
        throw new Failure(
          "Cancel the Hospital request or switch plans before changing pharmacy type.",
          403,
        );
      checkDesign(s);
      s.verification = "Pending";
      break;
    case "inventory":
      const previous = new Map(s.inventory.map((m) => [m.id, m]));
      const changedAt = new Date().toISOString();
      s.inventory = inventorySchema.parse(value).map((m) => {
        const old = previous.get(m.id);
        const changed =
          !old ||
          Object.keys({ ...old, ...m }).some(
            (k) =>
              k !== "updatedAt" &&
              m[k as keyof typeof m] !== old[k as keyof typeof m],
          );
        return {
          ...m,
          updatedAt: changed ? changedAt : old.updatedAt || changedAt,
        };
      });
      if (new Set(s.inventory.map((m) => m.id)).size !== s.inventory.length)
        throw new Failure("Duplicate medicine ID");
      if (duplicate(s.inventory))
        throw new Failure(
          "Duplicate medicine or batch. Edit the existing entry.",
        );
      break;
    case "stock":
    case "publish":
      {
        const stockOnly = action === "stock" || s.role === "Publisher";
        if (stockOnly && !s.published)
          throw new Failure("The owner must publish the website first.", 403);
        const reviewed = stockOnly
          ? { ...s, profile: s.published!.profile }
          : s;
        if (value !== true)
          throw new Failure("Confirm that you reviewed the website and stock.");
        if (s.status !== "Active")
          throw new Failure(
            "This website is paused. Activate it before publishing.",
            409,
          );
        const pending = ready(reviewed);
        if (pending.length)
          throw new Failure(
            "Before publishing, check " +
              pending.map((c) => c.detail).join(" · ") +
              ".",
          );
        checkDesign(reviewed);
        const next = publish(reviewed);
        s.published = next.published;
        s.history = next.history;
      }
      break;
    case "members":
      s.members = z
        .array(
          z.object({
            email: memberIdentity,
            role: roleSchema,
          }),
        )
        .max(20)
        .parse(value);
      if (
        s.members.some((m) => m.email === u.email) ||
        new Set(s.members.map((m) => m.email)).size !== s.members.length
      )
        throw new Failure("Choose a different account for each staff member.");
      for (const { email } of s.members) {
        if (
          email.startsWith("@") &&
          !(await one(db, [
            "SELECT id FROM pc_customers WHERE username=?",
            email.slice(1),
          ]))
        )
          throw new Failure(
            "Ask this staff member to create an account first.",
          );
      }
      break;
    case "document": {
      const doc = z
        .object({
          name: id,
          content: z
            .string()
            .max(700000)
            .regex(
              /^data:(?:application\/pdf;base64,JVBERi0|image\/png;base64,iVBORw0KGgo|image\/jpeg;base64,\/9j\/)[A-Za-z0-9+/]+=*$/,
            ),
        })
        .parse(value);
      if (
        doc.content.length > 667000 ||
        Buffer.byteLength(doc.content.split(",")[1], "base64") > 500000
      )
        throw new Failure("Maximum 500 KB");
      s.document = doc.name;
      s.verification = "Pending";
      let stored = doc.content;
      if (db.vault) {
        const prior = await one<{ content: string }>(db, [
          "SELECT content FROM pc_documents WHERE store=?",
          s.id,
        ]);
        const path = u.id + "/" + s.id + "/" + uid();
        upload = {
          path,
          content: doc.content,
          old: prior?.content.startsWith(u.id + "/" + s.id + "/")
            ? prior.content
            : undefined,
        };
        stored = path;
      }
      more.push([
        "INSERT INTO pc_documents(store,content) SELECT ?,? WHERE EXISTS(SELECT 1 FROM pc_pharmacies WHERE id=? AND stamp=?) ON CONFLICT(store) DO UPDATE SET content=excluded.content",
        s.id,
        stored,
        s.id,
        stamp,
      ]);
      break;
    }
    case "status":
    case "moderate":
      if (!privileged && s.notes === "Platform suspension") deny();
      if (
        privileged &&
        s.status === "Paused" &&
        s.notes !== "Platform suspension"
      )
        throw new Failure(
          "Only the owner can reopen an owner-paused website.",
          403,
        );
      s.status = z.enum(["Active", "Paused"]).parse(value);
      if (privileged)
        s.notes = s.status === "Paused" ? "Platform suspension" : "";
      break;
    case "qr":
      if (!s.published || s.status !== "Active")
        throw new Failure("Publish first");
      s.qr = true;
      break;
    case "rules":
      s.rules = ruleSchema.parse(value);
      if (!validDate(s.rules.date) || s.rules.date > ist())
        throw new Failure("Enter a valid effective date on or before today.");
      break;
    case "request":
      delete s.declineReason;
      s.requested = z.enum([...plans, ""]).parse(value);
      if (s.requested === "Hospital" && s.profile.type !== "Hospital")
        throw new Failure("Hospital plan requires a hospital pharmacy.", 403);
      if (s.requested === "Basic" && !professional(s))
        throw new Failure("Basic is already active.");
      break;
    case "decline":
      if (!s.requested) throw new Failure("No pending request");
      s.declineReason = z.string().trim().min(3).max(200).parse(value);
      s.requested = "";
      break;
    case "approve":
      if (!s.requested) throw new Failure("No pending request");
      if (value !== true) throw new Failure("Confirm the plan change.");
      const nextPlan = z.enum(plans).parse(s.requested);
      if (nextPlan === "Hospital" && s.profile.type !== "Hospital")
        throw new Failure("Hospital plan requires a hospital pharmacy.", 403);
      applyPlan(s, nextPlan);
      s.requested = "";
      break;
    case "payment": {
      if (personalMode())
        throw new Failure("Payments disabled during personal testing.", 403);
      const payment = z
        .object({ ref: id, amount: z.number().positive().max(1e7) })
        .parse(value);
      if (s.payments.some((p) => p.ref === payment.ref))
        throw new Failure("Duplicate reference");
      s.payments.unshift({ ...payment, date: now() });
      break;
    }
    case "support":
      s.tickets.unshift({
        id: uid(),
        text: z.string().trim().min(4).max(700).parse(value),
        closed: false,
      });
      break;
    case "resolve": {
      const resolution = z
        .object({ id, reply: z.string().trim().max(500).optional() })
        .parse(typeof value === "string" ? { id: value } : value);
      const ticket = s.tickets.find((t) => t.id === resolution.id && !t.closed);
      if (!ticket) throw new Failure("No open ticket found.", 409);
      ticket.closed = true;
      if (resolution.reply) ticket.reply = resolution.reply;
      break;
    }
    default:
      throw new Failure("Unsupported action");
  }
  if (upload) await db.vault!.upload(upload.path, upload.content);
  try {
    const counts = await db.batch([
      [
        "UPDATE pc_pharmacies SET slug=?,data=?,rev=rev+1,stamp=?,live=?,active=? WHERE id=? AND rev=?",
        s.slug,
        // A restricted view of the counters must not overwrite the stored draft on unrelated edits.
        meta(
          action === "profile"
            ? s
            : { ...s, profile: JSON.parse(row.data).profile },
        ),
        stamp,
        s.published?.id ?? null,
        +(s.status === "Active"),
        s.id,
        row.rev,
      ],
      ...extras(s, u, action, stamp),
      ...more,
    ]);
    if (!counts[0])
      throw new Failure("Store changed. Reload before saving.", 409);
  } catch (err) {
    if (upload) await db.vault!.remove(upload.path).catch(() => {});
    if (
      action === "slug" &&
      ["23505", "ERR_SQLITE_ERROR"].includes(
        (err as { code?: string }).code || "",
      )
    )
      throw new Failure("Address already in use", 409);
    throw err;
  }
  if (upload?.old) await db.vault!.remove(upload.old).catch(() => {});
}
export async function readExtra(db: Db, u: Actor, path: string[]) {
  if (path[0] === "platform") {
    if (!u.admin) deny();
    if (path[1] === "history")
      return db.all([
        "SELECT p.slug,a.event,a.created FROM pc_audit a JOIN pc_pharmacies p ON p.id=a.store WHERE a.event IN ('moderate','verify','rules','approve','decline','payment','resolve','checkout.test','checkout.cancelled','payment.test') ORDER BY a.created DESC LIMIT 30",
      ]);
    return (
      await db.all<{ data: string; rev: number; published: string | null }>([
        "SELECT p.data,p.rev,v.published FROM pc_pharmacies p LEFT JOIN pc_versions v ON p.live=v.id AND p.id=v.store ORDER BY p.slug",
      ])
    ).map((r) => {
      const {
        id,
        profile,
        notes,
        status,
        plan,
        planUntil,
        tickets,
        requested,
        rules,
        slug,
        document,
        verification,
      } = JSON.parse(r.data) as Store;
      return {
        id,
        slug,
        published: r.published,
        suspended: notes === "Platform suspension",
        name: profile.name,
        licenceExpiry: profile.licenceExpiry,
        hasDocument: !!document,
        verification: verification || "Pending",
        type: profile.type,
        status,
        plan,
        planUntil,
        tickets,
        requested,
        rules,
        rev: r.rev,
      };
    });
  }
  const [, store, version] = path;
  if (
    !store ||
    !(await one(db, [
      "SELECT id FROM pc_pharmacies WHERE owner=? AND id=?",
      u.id,
      store,
    ]))
  )
    deny();
  if (path[0] === "replenishment" || path[0] === "price-review") {
    const row = await one<RecordRow>(db, [
      columns + joins + "WHERE p.id=? AND p.owner=?",
      u.email,
      store,
      u.id,
    ]);
    if (!row || !professional(JSON.parse(row.data)))
      throw new Failure("Professional owner access required.", 403);
    if (path[0] === "price-review") {
      const current = JSON.parse(row.data) as Store;
      if (
        current.profile.type !== "Hospital" ||
        activePlan(current) !== "Hospital"
      )
        throw new Failure("Hospital plan and owner access required.", 403);
      return priceReview((await hydrate(db, row, u)).inventory);
    }
    const threshold = z.coerce
      .number()
      .int()
      .min(1)
      .max(10000)
      .parse(version ?? 10);
    return stockReport((await hydrate(db, row, u)).inventory, threshold);
  }
  if (path[0] === "document") {
    const doc = await one<{ content: string; data: string }>(db, [
      "SELECT d.content,p.data FROM pc_documents d JOIN pc_pharmacies p ON p.id=d.store WHERE d.store=? AND p.owner=?",
      store,
      u.id,
    ]);
    if (!doc) return undefined;
    if (doc.content.startsWith("data:")) return doc.content;
    if (!db.vault || !doc.content.startsWith(u.id + "/" + store + "/"))
      return deny();
    return db.vault.sign(doc.content, JSON.parse(doc.data).document);
  }
  if (path[0] === "audit")
    return db.all([
      "SELECT event,created FROM pc_audit WHERE store=? ORDER BY created DESC LIMIT 100",
      store,
    ]);
  if (path[0] === "versions") {
    if (version)
      return (
        await one<{ data: string }>(db, [
          "SELECT data FROM pc_versions WHERE store=? AND id=?",
          store,
          version,
        ])
      )?.data;
    return db.all([
      "SELECT id,published FROM pc_versions WHERE store=? ORDER BY published DESC",
      store,
    ]);
  }
  throw new Failure("Unknown endpoint", 404);
}

function applyPlan(s: Store, plan: Plan) {
  const start =
    activePlan(s) === plan && s.planUntil
      ? Math.max(Date.now(), Date.parse(s.planUntil))
      : Date.now();
  s.plan = plan;
  if (plan === "Basic") delete s.planUntil;
  else
    s.planUntil = new Date(start + subscriptionDays * 86400000).toISOString();
}
type BillingRow = { data: string; rev: number; owner: string };
const byOrder =
  "SELECT p.data,p.rev,p.owner FROM pc_pharmacies p JOIN pc_audit a ON a.store=p.id WHERE a.id=? AND a.event='checkout.test'";
const orderKey = (order: string) => "rzp:" + order;
function billingStore(row: BillingRow) {
  // Persist only the existing tenant metadata. Profile and inventory snapshots remain untouched.
  return JSON.parse(row.data) as Store;
}
async function saveBilling(
  db: Db,
  row: BillingRow,
  s: Store,
  event: string,
  actor: string,
  eventId = uid(),
) {
  const stamp = uid();
  const counts = await db.batch([
    [
      "UPDATE pc_pharmacies SET data=?,rev=rev+1,stamp=? WHERE id=? AND owner=? AND rev=?",
      json(s),
      stamp,
      s.id,
      row.owner,
      row.rev,
    ],
    [
      "INSERT INTO pc_audit(id,store,actor,event,created) SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM pc_pharmacies WHERE id=? AND stamp=?)",
      eventId,
      s.id,
      actor,
      event,
      now(),
      s.id,
      stamp,
    ],
  ]);
  return !!counts[0];
}
async function settle(
  db: Db,
  order: TestOrder,
  ref: string,
  source: "owner" | "webhook",
) {
  // Both notifications may reach us at once. Only one revision can win and extend the plan.
  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await one<BillingRow>(db, [byOrder, orderKey(order.orderId)]);
    if (!row) throw new Failure("Order unavailable.", 404);
    const s = billingStore(row);
    const existing = s.payments.find((p) => p.orderId === order.orderId);
    if (existing?.ref === ref) return { state: "captured" };
    if (
      existing ||
      s.checkout?.orderId !== order.orderId ||
      s.checkout.amount !== order.amount ||
      s.checkout.plan !== order.plan ||
      s.payments.some((p) => p.ref === ref)
    )
      throw new Failure("This order is no longer pending.", 409);
    if (s.checkout.plan === "Hospital" && s.profile.type !== "Hospital")
      throw new Failure("Hospital pharmacy required.", 403);
    applyPlan(s, order.plan);
    delete s.declineReason;
    delete s.checkout;
    s.payments.unshift({
      date: now(),
      ref,
      orderId: order.orderId,
      plan: order.plan,
      mode: "test",
      amount: order.amount / 100,
    });
    if (
      await saveBilling(
        db,
        row,
        s,
        "payment.test",
        source === "owner" ? row.owner : "razorpay",
        "rzp-payment:" + ref,
      )
    )
      return { state: "captured" };
  }
  throw new Failure("Record changed. Check payment status again.", 409);
}
const orderBody = z
  .object({ store: id, rev: z.number().int(), plan: z.enum(plans) })
  .strict();
const confirmBody = z.object({ store: id, orderId }).strict();
const signedBody = confirmBody
  .extend({ paymentId, signature: z.string().max(128) })
  .strict();
export async function billing(db: Db, u: Actor, action: string, body: unknown) {
  if (!paymentSetup().test || !(u.admin || u.tester)) deny();
  if (action === "connection") {
    if (!u.admin) deny();
    z.object({}).strict().parse(body);
    return checkConnection();
  }
  const signed = action === "verify" ? signedBody.parse(body) : null;
  const input =
    action === "order"
      ? orderBody.parse(body)
      : (signed ?? confirmBody.parse(body));
  const row = await one<BillingRow>(db, [
    "SELECT data,rev,owner FROM pc_pharmacies WHERE id=? AND owner=?",
    input.store,
    u.id,
  ]);
  if (!row) throw new Failure("Owner access required.", 403);
  const s = billingStore(row);
  if ("plan" in input) {
    if (s.status !== "Active" || s.requested)
      throw new Failure(
        "Resolve the pending request or website pause first.",
        409,
      );
    if (input.plan === "Hospital" && s.profile.type !== "Hospital") deny();
    if (s.checkout) {
      if (s.checkout.plan !== input.plan)
        throw new Failure("Finish or cancel the existing order first.", 409);
      return checkoutInfo(s.checkout);
    }
    if (row.rev !== input.rev)
      throw new Failure("Refresh before opening checkout.", 409);
    const amount = rates[input.plan] * 100;
    const order = await createOrder(amount);
    s.checkout = { plan: input.plan, orderId: order, amount, created: now() };
    if (
      !(await saveBilling(db, row, s, "checkout.test", u.id, orderKey(order)))
    )
      throw new Failure("Record changed. Refresh before retrying.", 409);
    return checkoutInfo(s.checkout);
  }
  const prior = s.payments.find(
    (p) => p.orderId === input.orderId && p.mode === "test",
  );
  if (prior) {
    if (signed && signed.paymentId !== prior.ref)
      throw new Failure("Payment reference mismatch.", 409);
    return { state: "captured" };
  }
  const order = s.checkout;
  if (!order || order.orderId !== input.orderId)
    throw new Failure("Order not found.", 404);
  if (signed) checkSignature(order, signed.paymentId, signed.signature);
  const payment = signed
    ? await fetchPayment(order, signed.paymentId)
    : await checkOrder(order);
  if (payment.state === "captured")
    return settle(db, order, payment.id, "owner");
  if (action === "cancel" && payment.state === "unpaid") {
    delete s.checkout;
    if (!(await saveBilling(db, row, s, "checkout.cancelled", u.id)))
      throw new Failure("Refresh and check payment status.", 409);
    return { state: "cancelled" };
  }
  return { state: payment.state };
}
export async function paymentHook(
  db: Db,
  raw: Buffer,
  signature: string | null,
) {
  const p = webhookPayment(raw, signature);
  if (!p) return { received: true };
  const row = await one<BillingRow>(db, [byOrder, orderKey(p.order_id)]);
  if (!row) return { received: true };
  const order = billingStore(row).checkout;
  if (!order || order.orderId !== p.order_id) return { received: true };
  const payment = await fetchPayment(order, p.id);
  if (payment.state === "pending") throw new Failure("Awaiting capture.", 503);
  if (payment.state === "captured") await settle(db, order, p.id, "webhook");
  return { received: true };
}
