import {
  counterLimits,
  plans,
  designIds,
  displayDesign,
  professional,
} from "./designs.ts";
import { approvedWhatsApp, whatsappDigits } from "./whatsapp.ts";
import { z } from "zod";
const short = z.string().trim().max(250);
const money = z.number().finite().nonnegative().max(10000000);
// Store the month in a sortable form for stock and expiry comparisons.
const expiryMonth = short
  .transform((value) =>
    value
      .replace(/^(\d{1,2})\/(\d{4})$/, "$2-$1")
      .replace(/^(\d{4})-([1-9])$/, "$1-0$2"),
  )
  .pipe(
    z
      .string()
      .regex(
        /^$|^\d{4}-(0[1-9]|1[0-2])$/,
        "Enter a valid expiry month, e.g. 2030-06 or 06/2030.",
      ),
  );
export const medicineSchema = z.object({
  id: short.min(1),
  name: short.min(1),
  brand: short,
  generic: short,
  manufacturer: short,
  strength: short,
  form: short,
  quantity: z.number().int().nonnegative().max(1000000),
  mrp: money,
  ptr: money,
  ptc: money,
  expiry: expiryMonth,
  batch: short.default(""),
  updatedAt: z.string().datetime().optional(),
});
const picture = z
  .string()
  .max(160100)
  .regex(
    /^$|^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+=*$/,
  );
export const profileSchema = z.object({
  name: short.min(1),
  type: z.enum(["Retail", "Hospital"]),
  owner: short,
  address: z.string().trim().max(1000),
  city: short,
  phone: short,
  whatsappEnabled: z.boolean().optional(),
  whatsapp: short
    .max(32)
    .refine((v) => !v || !!whatsappDigits(v), "Invalid WhatsApp number")
    .optional(),
  licence: short,
  licenceExpiry: short,
  pharmacist: short,
  registration: short,
  pharmacistPhoto: picture,
  logo: picture.optional(),
  hours: short,
  accent: z.enum(["teal", "blue", "purple"]),
  tagline: short,
  notice: z.string().trim().max(180).optional(),
  noticeHi: z.string().trim().max(180).optional(),
  counters: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(50),
        location: z.string().trim().min(1).max(120),
        hours: z.string().trim().min(1).max(70),
      }),
    )
    .max(counterLimits.Hospital)
    .optional(),
  design: z.enum(designIds).optional(),
});
export const snapshotSchema = z.object({
  id: short,
  date: short,
  items: z.array(medicineSchema).max(3000),
  profile: profileSchema,
});
export const ruleSchema = z.object({
  version: short.min(1),
  date: short.regex(/^\d{4}-\d{2}-\d{2}$/),
  source: short.min(1),
  verification: z.enum(["Pending", "Reviewed"]),
  days: z.number().int().min(1).max(90),
  photo: z.boolean(),
  prices: z.boolean(),
});
export const defaults = {
  version: "Pilot 1",
  date: "2026-12-24",
  source: "Internal readiness checklist",
  verification: "Pending" as const,
  days: 7,
  photo: true,
  prices: true,
};
export const memberIdentity = z
  .string()
  .trim()
  .max(254)
  .toLowerCase()
  .pipe(
    z.union([z.string().email(), z.string().regex(/^@[a-z][a-z0-9_]{3,31}$/)]),
  );
export const roleSchema = z.enum(["Viewer", "Staff", "Publisher"]);
export const storeSchema = z.object({
  id: short,
  slug: z.string().regex(/^[a-z0-9-]{3,80}$/),
  profile: profileSchema,
  inventory: z.array(medicineSchema).max(3000),
  published: snapshotSchema.nullable(),
  history: z
    .array(
      z.object({
        date: short,
        count: z.number().int().nonnegative(),
        note: short,
      }),
    )
    .max(100),
  status: z.enum(["Active", "Paused"]),
  plan: z.enum(["Pilot", "Basic", "Professional", "Hospital"]),
  planUntil: z.string().datetime().optional(),
  notes: z.string().max(1000),
  revision: z.number().int().default(0),
  role: z.enum(["Owner", "Viewer", "Staff", "Publisher"]).default("Owner"),
  rules: ruleSchema.default(defaults),
  qr: z.boolean().default(false),
  verification: z
    .enum(["Pending", "Reviewed", "Changes requested"])
    .default("Pending"),
  document: short.default(""),
  members: z
    .array(z.object({ email: memberIdentity, role: roleSchema }))
    .default([]),
  tickets: z
    .array(
      z.object({
        id: short,
        text: z.string().max(700),
        closed: z.boolean(),
        reply: z.string().max(500).optional(),
      }),
    )
    .default([]),
  checkout: z
    .object({
      orderId: short,
      plan: z.enum(plans),
      amount: z.number().int().positive(),
      created: z.string().datetime(),
    })
    .optional(),
  payments: z
    .array(
      z.object({
        date: short,
        ref: short,
        amount: money,
        orderId: short.optional(),
        plan: z.enum(plans).optional(),
        mode: z.literal("test").optional(),
      }),
    )
    .default([]),
  requested: short.default(""),
  declineReason: short.optional(),
});
export const workspaceSchema = z
  .object({
    stores: z.array(storeSchema).min(1).max(50),
    selected: short,
    language: z.enum(["en", "hi"]),
  })
  .superRefine((v, c) => {
    if (
      new Set(v.stores.map((s) => s.id)).size !== v.stores.length ||
      new Set(v.stores.map((s) => s.slug)).size !== v.stores.length ||
      !v.stores.some((s) => s.id === v.selected)
    )
      c.addIssue({ code: "custom", message: "Invalid store identity" });
    for (const s of v.stores)
      if (new Set(s.inventory.map((i) => i.id)).size !== s.inventory.length)
        c.addIssue({ code: "custom", message: "Duplicate medicine identity" });
  });
export type Medicine = z.infer<typeof medicineSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Store = z.infer<typeof storeSchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
export const uid = () => crypto.randomUUID();
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 52)
    .replace(/-$/, "") || "pharmacy";
export const emptyMedicine: Medicine = {
  id: "",
  name: "",
  brand: "",
  generic: "",
  manufacturer: "",
  strength: "",
  form: "Tablet",
  quantity: 0,
  mrp: 0,
  ptr: 0,
  ptc: 0,
  expiry: "",
  batch: "",
};
export const emptyProfile: Profile = {
  name: "",
  type: "Retail",
  owner: "",
  address: "",
  city: "",
  phone: "",
  licence: "",
  licenceExpiry: "",
  pharmacist: "",
  registration: "",
  pharmacistPhoto: "",
  hours: "9:00 AM – 9:00 PM",
  accent: "teal",
  tagline: "Your neighbourhood pharmacy",
};
export const newStore = (p: Profile): Store =>
  storeSchema.parse({
    id: uid(),
    slug: slugify(p.name) + "-" + uid().slice(0, 6),
    profile: p,
    inventory: [],
    published: null,
    history: [],
    status: "Active",
    plan: "Basic",
    notes: "",
  });
export const ist = (now = Date.now()) =>
  new Date(now + 19800000).toISOString().slice(0, 10);
export const validDate = (d: string) =>
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
export const expired = (m: Medicine) =>
  !!m.expiry && m.expiry < ist().slice(0, 7);
export const inStock = (m: Medicine) => m.quantity > 0 && !expired(m);
export const validPhone = (s: string) =>
  /^(?:\+?91|0)?[0-9]{10}$/.test(s.replace(/[\s()-]/g, ""));
export const template = (id: string) =>
  id === "demo-sharma" || id === "demo-o2";
export function reviewDays(published: string, period: number, at = Date.now()) {
  const due = ist(Date.parse(published) + period * 86400000);
  return Math.round((Date.parse(due) - Date.parse(ist(at))) / 86400000);
}
export const ready = (s: Store, hi = false) =>
  requirements(s, hi).filter((c) => c.required && !c.done);
export function requirements(s: Store, hi = false) {
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  const p = s.profile;
  const fields = (values: (string | false)[]) =>
    values.filter(Boolean).join(" · ");
  const profile = fields([
    !p.name.trim() && t("Pharmacy name", "फ़ार्मेसी का नाम"),
    !p.owner.trim() && t("Licence holder / owner", "लाइसेंस धारक / मालिक"),
    !p.address.trim() && t("Full address", "पूरा पता"),
    !p.city.trim() && t("City / district", "शहर / ज़िला"),
    !p.hours.trim() && t("Opening hours", "खुलने का समय"),
    !template(s.id) &&
      !validPhone(p.phone) &&
      t("Phone (10 digits, optional +91)", "फ़ोन (10 अंक, +91 वैकल्पिक)"),
  ]);
  const licence = fields([
    !p.licence.trim() && t("Drug licence number", "ड्रग लाइसेंस नंबर"),
    !validDate(p.licenceExpiry)
      ? t("Valid expiry date", "सही समाप्ति तिथि")
      : p.licenceExpiry < ist() &&
        t(
          "Licence expired. Update the expiry date",
          "लाइसेंस की अवधि समाप्त हुई। नई तारीख भरें",
        ),
  ]);
  const pharmacist = fields([
    !p.pharmacist.trim() && t("Full name", "पूरा नाम"),
    !p.registration.trim() && t("Registration number", "पंजीकरण नंबर"),
    s.rules.photo &&
      !p.pharmacistPhoto &&
      !template(s.id) &&
      t("Pharmacist photo", "फार्मासिस्ट की फ़ोटो"),
  ]);
  const hospital = p.type === "Hospital" && s.rules.prices;
  const stock = !s.inventory.length
    ? hospital
      ? t(
          "Add a medicine with brand, generic name, manufacturer, PTR and PTC",
          "ब्रांड, जेनेरिक नाम, निर्माता, PTR और PTC के साथ दवा जोड़ें",
        )
      : t("Add at least one medicine", "कम से कम एक दवा जोड़ें")
    : duplicate(s.inventory)
      ? t(
          "Resolve duplicate medicines or batches",
          "दोहराई गई दवा या बैच ठीक करें",
        )
      : "";
  const incomplete = hospital
    ? s.inventory.filter((m) => missingPriceFields(m).length)
    : [];
  const prices = incomplete.length
    ? t("Incomplete rows", "अधूरी पंक्तियाँ") +
      " (" +
      incomplete.length +
      ") · " +
      [...new Set(incomplete.flatMap(missingPriceFields))].join(", ")
    : "";
  return [
    {
      label: "Business, owner, address, city, hours and phone",
      done: !profile,
      detail: profile,
      required: true,
      tab: "profile",
    },
    {
      label: "Valid licence and expiry",
      done: !licence,
      detail: licence,
      required: true,
      tab: "licence",
    },
    {
      label: s.rules.photo
        ? "Pharmacist, registration and required photo"
        : "Pharmacist and registration",
      done: !pharmacist,
      detail: pharmacist,
      required: true,
      tab: "pharmacist",
    },
    {
      label: "Stock list prepared",
      done: !stock,
      detail: stock,
      required: true,
      tab: "inventory",
    },
    ...(hospital && s.inventory.length
      ? [
          {
            label: "Hospital price fields entered",
            done: !prices,
            detail: prices,
            required: true,
            tab: "inventory",
          },
        ]
      : []),
    {
      label: "Website published",
      done: !!s.published && s.status === "Active",
      tab: "website",
      required: false,
      detail: "",
    },
    {
      label: "Stock reviewed in time",
      done: !!s.published && reviewDays(s.published.date, s.rules.days) > 0,
      tab: "compliance",
      required: false,
      detail: "",
    },
    {
      label: "QR code downloaded",
      done: s.qr,
      tab: "qr",
      required: false,
      detail: "",
    },
  ];
}
export const formatDate = (value: string) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : "Not yet";
export const currency = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
// A disabled contact remains in the owner's draft only.
export function publishableProfile(profile: Profile): Profile {
  if (approvedWhatsApp(profile)) return profile;
  const { whatsapp, whatsappEnabled, ...rest } = profile;
  return rest;
}
export function publish(s: Store): Store {
  const date = new Date().toISOString();
  return {
    ...s,
    published: {
      id: uid(),
      date,
      items: s.inventory.map((m) => ({ ...m })),
      profile: {
        ...publishableProfile(s.profile),
        design: displayDesign(
          s.profile.type,
          s.profile.design,
          professional(s),
        ),
      },
    },
    history: [
      {
        date,
        count: s.inventory.length,
        note: s.published
          ? "Stock reviewed & republished"
          : "Website first published",
      },
      ...s.history,
    ].slice(0, 100),
  };
}
export function seed(): Workspace {
  const sample = [
    ["Paracetamol", "500 mg", "Tablet", 120, 32, 23, 29],
    ["ORS", "21 g", "Sachet", 48, 22, 15, 20],
    ["Cetirizine", "10 mg", "Tablet", 82, 45, 28, 39],
    ["Vitamin C", "500 mg", "Tablet", 27, 95, 65, 85],
    ["Antacid", "200 ml", "Syrup", 19, 125, 88, 115],
    ["Glucose powder", "100 g", "Powder", 0, 55, 40, 50],
    ["Calcium", "500 mg", "Tablet", 12, 180, 130, 160],
    ["Bandage", "5 cm", "Medical supply", 66, 35, 22, 30],
    ["Saline nasal spray", "20 ml", "Spray", 8, 135, 95, 120],
    ["Digital thermometer", "1 unit", "Device", 6, 220, 150, 199],
    ["Zinc", "20 mg", "Tablet", 28, 72, 49, 65],
    ["Sterile gauze", "10 cm", "Medical supply", 0, 45, 28, 39],
  ] as const;
  const profile: Profile = {
    ...emptyProfile,
    name: "Sharma Medical Store",
    owner: "Amit Sharma (Demo)",
    address: "Civil Lines, Prayagraj, Uttar Pradesh",
    city: "Prayagraj",
    phone: "",
    licence: "DEMO-UP-001",
    licenceExpiry: String(Number(ist().slice(0, 4)) + 1) + "-12-31",
    pharmacist: "Amit Sharma (Demo)",
    registration: "DEMO-PH-001",
    tagline: "Your neighbourhood pharmacy.",
  };
  let first: Store = {
    ...newStore(profile),
    id: "demo-sharma",
    slug: "sharma-medical-demo",
    plan: "Professional",
    planUntil: new Date(Date.now() + 30 * 86400000).toISOString(),
    inventory: sample.map(
      ([name, strength, form, quantity, mrp, ptr, ptc], i) => ({
        ...emptyMedicine,
        id: "demo-med-" + i,
        name,
        brand: "",
        generic: name,
        manufacturer: "Illustrative manufacturer",
        strength,
        form,
        quantity,
        mrp,
        ptr,
        ptc,
        expiry: String(Number(ist().slice(0, 4)) + 2) + "-12",
      }),
    ),
  };
  first = publish(first);
  first.published!.date = new Date(Date.now() - 5 * 86400000).toISOString();
  first.history[0].date = first.published!.date;
  const second = {
    ...newStore({
      ...emptyProfile,
      name: "O2 Hospital Pharmacy",
      type: "Hospital",
      city: "Mirzapur",
      address: "Mirzapur, Uttar Pradesh (Demo)",
      owner: "Demo operator",
      licence: "DEMO-HOSP-002",
    }),
    id: "demo-o2",
    slug: "o2-hospital-demo",
    plan: "Basic" as const,
  };
  return { stores: [first, second], selected: first.id, language: "en" };
}
// CSV parser supports quoted cells, commas, escaped quotation marks and line breaks.
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (ch === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (quoted) throw Error("Unclosed quoted cell");
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}
export const csvColumns = [
  "name",
  "brand",
  "generic",
  "manufacturer",
  "strength",
  "form",
  "quantity",
  "mrp",
  "ptr",
  "ptc",
  "expiry",
  "batch",
] as const;
export function importCSV(text: string): Medicine[] {
  const rows = parseCSV(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) throw Error("Add at least one data row.");
  const header = rows.shift()!.map((x) => x.trim().toLowerCase());
  if (!header.includes("name") || !header.includes("quantity"))
    throw Error("CSV requires name and quantity columns.");
  if (rows.length > 3000) throw Error("Maximum 3,000 medicines per import.");
  return rows.map((r, i) => {
    const item: any = { ...emptyMedicine, id: uid() };
    for (const k of csvColumns) {
      const index = header.indexOf(k);
      if (index >= 0) {
        const val = (r[index] || "").trim();
        item[k] = ["quantity", "mrp", "ptr", "ptc"].includes(k)
          ? val === ""
            ? 0
            : Number(val)
          : val;
      }
    }
    const parsed = medicineSchema.safeParse(item);
    if (!parsed.success) throw Error("Invalid medicine data on row " + (i + 2));
    return parsed.data;
  });
}
export const toCSV = (items: Medicine[]) =>
  [
    csvColumns.join(","),
    ...items.map((m) =>
      csvColumns
        .map((k) => {
          let v = String(m[k]);
          if (typeof m[k] === "string" && /^[\s]*[=+\-@\t\r]/.test(v))
            v = "'" + v;
          return '"' + v.replace(/"/g, '""') + '"';
        })
        .join(","),
    ),
  ].join("\r\n");

export function project(
  snapshot: NonNullable<Store["published"]>,
  period = 7,
  prices = true,
  pro = false,
  hospitalTools = false,
) {
  const { date, profile: p, items } = snapshot;
  const whatsapp = approvedWhatsApp(p);
  const directory = pro && hospitalTools && p.type === "Hospital";
  const limit = directory ? counterLimits.Hospital : counterLimits.Professional;
  const {
    name,
    type,
    city,
    phone,
    address,
    licence,
    pharmacist,
    registration,
    pharmacistPhoto,
    hours,
    accent,
    tagline,
  } = p;
  return {
    date,
    period,
    profile: {
      name,
      design: displayDesign(type, p.design, pro),
      ...(pro && (p.notice || p.noticeHi)
        ? { notice: p.notice, noticeHi: p.noticeHi }
        : {}),
      ...(pro && p.counters?.length
        ? {
            ...(directory ? { counterSearch: true } : {}),
            counters: p.counters
              .slice(0, limit)
              .map(({ name, location, hours }) => ({
                name,
                location,
                hours,
              })),
          }
        : {}),
      logo: p.logo || "",
      type,
      city,
      phone: validPhone(phone) ? phone : "",
      ...(whatsapp ? { whatsapp: "+" + whatsapp } : {}),
      address,
      licence,
      pharmacist,
      registration,
      pharmacistPhoto,
      hours,
      accent,
      tagline,
    },
    items: combineBatches(items, p.type === "Hospital" && prices).map(
      ({
        name,
        brand,
        generic,
        strength,
        form,
        manufacturer,
        ptr,
        ptc,
        ...m
      }) => ({
        name,
        brand,
        generic,
        strength,
        form,
        available: inStock({
          name,
          brand,
          generic,
          strength,
          form,
          manufacturer,
          ptr,
          ptc,
          ...m,
        }),
        ...(p.type === "Hospital" && prices ? { manufacturer, ptr, ptc } : {}),
      }),
    ),
  };
}
export type PublicPage = ReturnType<typeof project>;
export function findStock(
  items: PublicPage["items"],
  term: string,
  only: boolean,
  form: string,
) {
  const parts = term.trim().toLowerCase().split(/\s+/);
  return items.filter(
    (m) =>
      (!only || m.available) &&
      (!form || form === m.form) &&
      parts.every((w) =>
        [m.name, m.generic, m.brand, m.strength, m.form, m.manufacturer]
          .join(" ")
          .toLowerCase()
          .includes(w),
      ),
  );
}
export const duplicate = (rows: Medicine[]) => {
  const ids = new Set<string>(),
    keys = new Set<string>();
  return rows.some((m) => {
    let key = JSON.stringify(
      [
        m.name,
        m.brand,
        m.strength,
        m.form,
        m.manufacturer,
        m.batch,
        m.expiry,
      ].map((s) => s.trim().toLowerCase()),
    );
    if (ids.has(m.id) || keys.has(key)) return true;
    keys.add(key);
    ids.add(m.id);
    return false;
  });
};
export const routeSlug = (host: string, domain: string) => {
  const h = host.toLowerCase().split(":")[0],
    suffix = "." + domain.toLowerCase();
  const s = domain && h.endsWith(suffix) ? h.slice(0, -suffix.length) : "";
  return /^[a-z0-9-]{3,80}$/.test(s) &&
    !["www", "app", "api", "admin"].includes(s)
    ? s
    : "";
};

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(63)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .refine(
    (v) =>
      ![
        "www",
        "app",
        "admin",
        "api",
        "login",
        "sample-pharmacy",
        "sharma-medical-demo",
        "o2-hospital-demo",
      ].includes(v),
    "Reserved website address",
  );
function combineBatches(rows: Medicine[], prices: boolean) {
  const byKey = new Map<string, Medicine>();
  for (const row of rows) {
    const key = JSON.stringify([
      row.name,
      row.generic,
      row.brand,
      row.form,
      row.strength,
      ...(prices ? [row.manufacturer, row.ptr, row.ptc] : []),
    ]).toLowerCase();
    if (!byKey.has(key) || inStock(row)) byKey.set(key, row);
  }
  return Array.from(byKey.values());
}
export function alerts(s: Store, now = Date.now()) {
  const messages: { kind: string; text: string; day: string }[] = [];
  const today = ist(now);
  if (s.published) {
    const date = ist(Date.parse(s.published.date) + s.rules.days * 86400000);
    const left = reviewDays(s.published.date, s.rules.days, now);
    if (left <= 2)
      messages.push({
        kind:
          left < 0
            ? "overdue"
            : left === 0
              ? "due"
              : left === 1
                ? "tomorrow"
                : "upcoming",
        day: date,
        text:
          left < 0
            ? "Stock review overdue by " + -left + " day(s)"
            : left === 0
              ? "Stock review due today"
              : "Review stock in " + left + " day(s)",
      });
  }
  const expiry = s.profile.licenceExpiry;
  if (validDate(expiry)) {
    const days = Math.round(
      (Date.parse(expiry) - Date.parse(today)) / 86400000,
    );
    if (days <= 30)
      messages.push({
        kind:
          days < 0
            ? "expired"
            : days === 0
              ? "expires"
              : days <= 7
                ? "week"
                : "month",
        day: expiry,
        text:
          days < 0
            ? "Licence expired"
            : days === 0
              ? "Licence expires today"
              : "Licence expires in " + days + " day(s)",
      });
  }
  const count = s.inventory.filter((m) => expired(m) && m.quantity > 0).length;
  if (count)
    messages.push({
      kind: "stock-expired",
      day: today,
      text: count + " expired stock item(s) excluded from availability",
    });
  return messages;
}

// Treat these as checks for missing disclosure fields, not a judgement about regulated prices.
export function missingPriceFields(m: Medicine) {
  const missing: string[] = [];
  if (!m.brand.trim()) missing.push("Brand");
  if (!m.generic.trim()) missing.push("Generic");
  if (!m.manufacturer.trim()) missing.push("Manufacturer");
  if (!(m.ptr > 0)) missing.push("PTR");
  if (!(m.ptc > 0)) missing.push("PTC");
  return missing;
}
