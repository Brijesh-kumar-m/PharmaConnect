"use client";
import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Cross,
  LayoutDashboard,
  Globe,
  Package,
  Users,
  FileCheck,
  ShieldCheck,
  QrCode,
  CreditCard,
  Settings,
  Store as StoreIcon,
  Search,
  Bell,
  ChevronDown,
  Plus,
  ExternalLink,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  Upload,
  Download,
  Pencil,
  Trash2,
  X,
  Menu,
  PanelTop,
  Building2,
  Copy,
  CalendarDays,
  CircleHelp,
  Check,
  Pill,
  RefreshCw,
  Languages,
  UserRound,
  FileSpreadsheet,
  Monitor,
  Smartphone,
  LogOut,
} from "lucide-react";
import {
  type Workspace,
  type Store,
  type Profile,
  type Medicine,
  seed,
  newStore,
  emptyProfile,
  emptyMedicine,
  uid,
  requirements,
  publish,
  formatDate,
  currency,
  toCSV,
  medicineSchema,
} from "../lib/pharma";
import { Landing } from "./landing";
import { alerts, slugSchema, workspaceSchema, reviewDays } from "../lib/pharma";
import { api, Importer, Extras, fileLink } from "./extras";
import {
  project,
  ready,
  duplicate,
  inStock,
  expired,
  storeSchema,
} from "../lib/pharma";
import { privatePilot, signOut } from "../lib/config";
import { qrPNG, qrSVG } from "../lib/qr";
import PlanComparison, { rates } from "./plan-comparison";
import { VisitorTools, ReviewReport } from "./pro-tools";
import DesignPicker from "./design-picker";
import {
  available,
  displayDesign,
  fallback,
  professional,
} from "../lib/designs";
import StoreView from "./store-view";
type Tab =
  | "overview"
  | "inventory"
  | "website"
  | "profile"
  | "licence"
  | "pharmacist"
  | "compliance"
  | "qr"
  | "billing"
  | "admin"
  | "settings"
  | "home";
const nav = [
  ["overview", LayoutDashboard, "Overview", "अवलोकन"],
  ["inventory", Package, "Medicine inventory", "दवा स्टॉक"],
  ["website", Globe, "My website", "मेरी वेबसाइट"],
  ["profile", StoreIcon, "Store profile", "स्टोर प्रोफाइल"],
  ["licence", FileCheck, "Drug licence", "ड्रग लाइसेंस"],
  ["pharmacist", Users, "Pharmacist", "फार्मासिस्ट"],
  ["compliance", ShieldCheck, "Readiness checklist", "अनुपालन चेकलिस्ट"],
  ["qr", QrCode, "QR & signage", "QR कोड"],
  ["billing", CreditCard, "Plans & billing", "प्लान और बिलिंग"],
  ["admin", Building2, "Stores & staff", "स्टोर और स्टाफ"],
  ["settings", Settings, "Settings", "सेटिंग्स"],
  ["home", PanelTop, "Platform home", "प्लेटफॉर्म"],
] as const;
const download = (name: string, content: string, type = "text/plain") => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const today = () =>
  new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Kolkata",
  });
function Tag({
  children,
  tone = "good",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={"tag " + tone}>{children}</span>;
}
function Button({
  children,
  onClick,
  kind = "outline",
  disabled = false,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  kind?: string;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      className={"btn " + kind}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  placeholder = "",
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        type={type}
        required={required}
        placeholder={placeholder}
        min={type === "number" ? 0 : undefined}
        step={type === "number" ? "any" : undefined}
      />
    </label>
  );
}
function Section({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="section-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={close}>
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <h2>{title}</h2>
          <button className="icon-btn" onClick={close} aria-label="Close">
            <X />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
function Stat({
  title,
  value,
  note,
  icon: Icon,
  tone = "teal",
}: {
  title: string;
  value: string | number;
  note: string;
  icon: any;
  tone?: string;
}) {
  return (
    <div className="panel stat">
      <div className="stat-top">
        <span>{title}</span>
        <span className={"stat-icon " + tone}>
          <Icon size={20} />
        </span>
      </div>
      <strong>{value}</strong>
      <p>{note}</p>
    </div>
  );
}
export default function WorkspaceApp({
  demoOnly = false,
  autoDemo = false,
}: {
  demoOnly?: boolean;
  autoDemo?: boolean;
}) {
  const [ws, setWs] = useState<Workspace | null>(null),
    [mode, setMode] = useState<"cloud" | "local">("cloud"),
    [user, setUser] = useState("Owner"),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [tab, setTab] = useState<Tab>("overview"),
    [mobile, setMobile] = useState(false),
    [modal, setModal] = useState<
      | null
      | "medicine"
      | "import"
      | "new"
      | "publish"
      | "notifications"
      | "remove"
    >(null),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all"),
    [med, setMed] = useState<Medicine>(emptyMedicine),
    [draft, setDraft] = useState<Profile>(emptyProfile),
    [newProfile, setNewProfile] = useState<Profile>(emptyProfile),
    [previewMode, setPreviewMode] = useState("desktop"),
    [confirmReview, setConfirmReview] = useState(false);

  const [guest, setGuest] = useState(demoOnly && !autoDemo),
    [admin, setAdmin] = useState(false),
    [error, fail] = useState(""),
    [unsaved, dirty] = useState(false);
  const hydrate = (d: any) => {
    setWs(d.workspace);
    setUser(d.user);
    setAdmin(d.admin);
  };
  const openDemo = () => {
    try {
      const data = localStorage.getItem("pc-demo-v2");
      const saved = data ? workspaceSchema.parse(JSON.parse(data)) : seed();
      localStorage.setItem("pc-demo-v2", JSON.stringify(saved));
      setWs(saved);
    } catch {
      setWs(seed());
    }
    setMode("local");
    setGuest(false);
  };
  useEffect(() => {
    if (autoDemo) {
      openDemo();
      return;
    }
    if (demoOnly) return;
    api("workspace")
      .then((d) => (d ? hydrate(d) : setGuest(true)))
      .catch(() => fail("Could not load the database. Reload to retry."));
  }, []);
  const s = ws?.stores.find((x) => x.id === ws.selected) || ws?.stores[0];
  useEffect(() => {
    if (s) {
      setDraft({
        ...s.profile,
        design: displayDesign(
          s.profile.type,
          s.profile.design,
          professional(s),
        ),
      });
      dirty(false);
      setQuery("");
      setFilter("all");
    }
  }, [s?.id, tab, s?.planUntil]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(t);
  }, [notice]);
  const commit = async (
    action: string,
    value: unknown,
    message = "Saved",
    target?: { id: string; rev: number },
  ) => {
    if (busy || !ws) return false;
    setBusy(true);
    fail("");
    try {
      if (mode === "cloud")
        hydrate(
          await api("workspace", {
            action,
            value,
            store: target?.id || s?.id,
            rev: target?.rev ?? s?.revision,
          }),
        );
      else {
        const w = structuredClone(ws),
          x = w.stores.find((v) => v.id === (target?.id || s?.id))!;
        switch (action) {
          case "create": {
            const a = newStore(value as Profile);
            w.stores.push(a);
            w.selected = a.id;
            break;
          }
          case "select":
            w.selected = String(value);
            break;
          case "language":
            w.language = value as Workspace["language"];
            break;
          case "slug": {
            const slug = slugSchema.parse(value);
            if (
              x.published ||
              w.stores.some((y) => y.id !== x.id && y.slug === slug)
            )
              throw Error("That address is unavailable.");
            x.slug = slug;
            break;
          }
          case "stock": {
            if (!x.published) throw Error("Publish the website first.");
            const next = publish({ ...x, profile: x.published.profile });
            x.published = next.published;
            x.history = next.history;
            break;
          }
          case "publish":
            Object.assign(x, publish(x));
            break;
          case "inventory":
            x.inventory = value as Medicine[];
            if (duplicate(x.inventory))
              throw Error("Duplicate medicine or batch");
            break;
          case "profile":
            x.profile = value as Profile;
            if (!available(x.profile.type, x.profile.design, professional(x)))
              throw Error("Template unavailable on this plan.");
            break;
          case "status":
            x.status = value as Store["status"];
            break;
          case "request":
            x.requested = String(value);
            break;
          case "qr":
            x.qr = true;
            break;
          default:
            throw Error("Sign in to use this feature.");
        }
        workspaceSchema.parse(w);
        w.stores = w.stores.map((store) => storeSchema.parse(store));
        localStorage.setItem("pc-demo-v2", JSON.stringify(w));
        setWs(w);
      }
      setNotice(message);
      return true;
    } catch (e) {
      fail((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const update = (next: Store, message?: string) =>
    next.inventory !== s?.inventory
      ? commit("inventory", next.inventory, message)
      : commit("profile", next.profile, message);
  const save = (next: Workspace, message: string) =>
    commit("language", next.language, message);
  const go = (t: Tab) => {
    if (unsaved && t !== tab && !window.confirm("Discard unsaved changes?"))
      return;
    setTab(t);
    setMobile(false);
    setQuery("");
  };
  const select = async (id: string) => {
    if (unsaved && !window.confirm("Discard unsaved changes?")) return;
    dirty(false);
    const x = ws!.stores.find((x) => x.id === id)!;
    if (await commit("select", id, "Store switched", { id, rev: x.revision })) {
      setTab("overview");
      setMobile(false);
    }
  };
  const visible = useMemo(
    () =>
      s?.inventory.filter(
        (m) =>
          (m.name + " " + m.brand + " " + m.generic + " " + m.strength)
            .toLowerCase()
            .includes(query.toLowerCase()) &&
          (filter === "all" ||
            (filter === "available" && inStock(m)) ||
            (filter === "out" && !inStock(m)) ||
            (filter === "low" && inStock(m) && m.quantity <= 10)),
      ) || [],
    [s, query, filter],
  );
  if (guest) return <Landing demoOnly={demoOnly} local={openDemo} />;
  if (!ws)
    return (
      <main className="empty-screen">
        <h2>{error || "Opening PharmaConnect…"}</h2>
        {error && (
          <button className="btn primary" onClick={() => location.reload()}>
            Retry
          </button>
        )}
      </main>
    );
  if (!s)
    return (
      <main className="empty-screen">
        <section className="panel pc-onboarding">
          {admin && (
            <a className="btn outline" href="/admin">
              <ShieldCheck size={16} /> Developer console
            </a>
          )}
          <h1>Register a pharmacy</h1>
          <p>
            Choose your pharmacy type. Complete the checklist before publishing.
          </p>
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              commit("create", newProfile);
            }}
          >
            <Field
              label="Pharmacy name"
              required
              value={newProfile.name}
              onChange={(name) => setNewProfile({ ...newProfile, name })}
            />
            <label className="field">
              Pharmacy type
              <select
                aria-label="Pharmacy type"
                value={newProfile.type}
                onChange={(e) =>
                  setNewProfile({
                    ...newProfile,
                    type: e.target.value as Profile["type"],
                    accent: e.target.value === "Hospital" ? "blue" : "teal",
                  })
                }
              >
                <option>Retail</option>
                <option>Hospital</option>
              </select>
            </label>
            <Button type="submit" kind="primary" disabled={busy}>
              Create pharmacy
            </Button>
            <a href={signOut}>Sign out</a>
          </form>
          <p className="error">{error}</p>
        </section>
      </main>
    );
  const owner = s.role === "Owner",
    edit = owner || s.role === "Staff" || s.role === "Publisher",
    canPublish = owner || s.role === "Publisher",
    isLive = !!s.published && s.status === "Active";
  const pro = professional(s);
  const stockOnly = !!s.published && (tab !== "website" || !owner);
  const reviewed = stockOnly ? { ...s, profile: s.published!.profile } : s;
  const notices = alerts(s);
  const checks = requirements(s),
    complete = checks.filter((c) => c.done).length,
    progress = Math.round((complete / checks.length) * 100);
  const stock = s.inventory.filter((m) => inStock(m)).length,
    low = s.inventory.filter((m) => inStock(m) && m.quantity <= 10).length;
  const days = s.published
    ? Math.max(0, reviewDays(s.published.date, s.rules.days))
    : 0;
  const initial = (s.profile.name || "P")
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  const pageUrl =
    typeof window !== "undefined"
      ? window.location.origin + "/store/" + s.slug
      : "/store/" + s.slug;
  const previewUrl =
    mode === "local" ? window.location.origin + "/demo/" + s.slug : pageUrl;
  const qrUrl =
    mode === "local"
      ? window.location.origin + "/store/sample-pharmacy"
      : pageUrl;
  const qr = () => qrSVG(qrUrl);
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Copied to clipboard");
    } catch {
      setNotice("Clipboard unavailable. Select and copy the link manually.");
    }
  };
  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (
      await update(
        { ...s, profile: draft },
        "Profile saved. Publish to update your website.",
      )
    )
      dirty(false);
  };
  const setP = (key: keyof Profile, val: string) => {
    dirty(true);
    setDraft((d) =>
      key === "type" && (val === "Retail" || val === "Hospital")
        ? {
            ...d,
            type: val,
            design: fallback(val),
            accent: val === "Hospital" ? "blue" : "teal",
          }
        : { ...d, [key]: val },
    );
  };
  const setN = (key: keyof Profile, val: string) =>
    setNewProfile((d) => ({
      ...d,
      [key]: val,
      ...(key === "type"
        ? { accent: val === "Hospital" ? ("blue" as const) : ("teal" as const) }
        : {}),
    }));
  const saveMed = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = medicineSchema.safeParse({ ...med, id: med.id || uid() });
    if (!parsed.success) {
      fail("Check the medicine name, quantities and prices.");
      return;
    }
    const exists = s.inventory.some((x) => x.id === parsed.data.id);
    if (
      await update(
        {
          ...s,
          inventory: exists
            ? s.inventory.map((x) =>
                x.id === parsed.data.id ? parsed.data : x,
              )
            : [...s.inventory, parsed.data],
        },
        "Medicine saved to draft inventory",
      )
    )
      setModal(null);
  };
  const beginPublish = () => {
    if (!owner && !s.published) {
      fail("Only an owner can publish the first website.");
      return;
    }
    if (!canPublish) {
      fail("Publisher access required.");
      return;
    }
    if (unsaved) {
      fail("Save changes before publishing.");
      return;
    }
    setConfirmReview(false);
    setModal("publish");
  };
  const performPublish = async () => {
    if (!confirmReview || ready(reviewed).length) return;
    if (
      await commit(
        stockOnly ? "stock" : "publish",
        true,
        stockOnly ? "Stock published" : "Website and stock published",
      )
    )
      setModal(null);
  };
  const addStore = () => {
    setNewProfile({ ...emptyProfile });
    setModal("new");
  };
  const createStore = async (e: FormEvent) => {
    e.preventDefault();
    if (!newProfile.name.trim()) return;
    if (
      await commit(
        "create",
        newProfile,
        "Store created. Complete your profile.",
      )
    ) {
      setModal(null);
      go("profile");
    }
  };
  const heading = nav.find((n) => n[0] === tab)?.[2] || "Overview";
  const lang = ws.language === "hi";
  const t = (a: string, b: string) => (lang ? b : a);
  const table = (items: Medicine[], compact = false) => (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Medicine</th>
            <th>Stock</th>
            <th>MRP</th>
            {s.profile.type === "Hospital" && (
              <>
                <th>PTR</th>
                <th>PTC</th>
              </>
            )}
            <th>Status</th>
            {!compact && edit && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((m) => (
            <tr key={m.id}>
              <td>
                <div className="medicine-cell">
                  <span className="medicine-icon">
                    <Pill size={18} />
                  </span>
                  <div>
                    <b>
                      {m.name} {m.strength}
                    </b>
                    <small>{m.brand || m.generic || m.form}</small>
                  </div>
                </div>
              </td>
              <td>{m.quantity}</td>
              <td>{currency(m.mrp)}</td>
              {s.profile.type === "Hospital" && (
                <>
                  <td>{currency(m.ptr)}</td>
                  <td>{currency(m.ptc)}</td>
                </>
              )}
              <td>
                <Tag
                  tone={
                    !inStock(m) ? "muted" : m.quantity <= 10 ? "warn" : "good"
                  }
                >
                  {!inStock(m)
                    ? expired(m)
                      ? "Expired"
                      : "Out of stock"
                    : m.quantity <= 10
                      ? "Low stock"
                      : "In stock"}
                </Tag>
              </td>
              {!compact && edit && (
                <td>
                  <div className="actions">
                    <button
                      className="icon-btn"
                      title="Edit medicine"
                      onClick={() => {
                        setMed({ ...m });
                        setModal("medicine");
                      }}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="icon-btn danger"
                      title="Delete medicine"
                      onClick={() => {
                        setMed(m);
                        setModal("remove");
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!items.length && (
        <div className="no-data">
          <Package size={30} />
          <p>No medicines match your search.</p>
        </div>
      )}
    </div>
  );
  const draftPage =
    tab === "website" && draft.name && draft.type === s.profile.type
      ? project(
          {
            id: "preview",
            date: new Date().toISOString(),
            items: s.inventory,
            profile: draft,
          },
          s.rules.days,
          s.rules.prices,
          pro,
        )
      : null;
  const profileForm = (
    fields: "profile" | "licence" | "pharmacist" | "website",
  ) => (
    <form onSubmit={saveProfile}>
      <div className="form-grid">
        {fields === "profile" && (
          <>
            <Field
              label="Pharmacy name"
              required
              value={draft.name}
              onChange={(v) => setP("name", v)}
            />
            <label className="field">
              <span>Pharmacy type</span>
              <select
                value={draft.type}
                onChange={(e) => setP("type", e.target.value)}
              >
                <option>Retail</option>
                <option>Hospital</option>
              </select>
            </label>
            <Field
              label="Licence holder / owner"
              value={draft.owner}
              onChange={(v) => setP("owner", v)}
            />
            <Field
              label="Phone"
              value={draft.phone}
              onChange={(v) => setP("phone", v)}
              placeholder="Store contact number"
            />
            <Field
              label="Full address"
              value={draft.address}
              onChange={(v) => setP("address", v)}
            />
            <Field
              label="City / district"
              value={draft.city}
              onChange={(v) => setP("city", v)}
            />
            <Field
              label="Opening hours"
              value={draft.hours}
              onChange={(v) => setP("hours", v)}
            />
          </>
        )}
        {fields === "licence" && (
          <>
            <Field
              label="Drug licence number"
              value={draft.licence}
              onChange={(v) => setP("licence", v)}
            />
            <Field
              label="Licence expiry"
              type="date"
              value={draft.licenceExpiry}
              onChange={(v) => setP("licenceExpiry", v)}
            />
            <Field
              label="Licence holder"
              value={draft.owner}
              onChange={(v) => setP("owner", v)}
            />
          </>
        )}
        {fields === "pharmacist" && (
          <>
            <Field
              label="Full name"
              value={draft.pharmacist}
              onChange={(v) => setP("pharmacist", v)}
            />
            <Field
              label="Registration number"
              value={draft.registration}
              onChange={(v) => setP("registration", v)}
            />
            <label className="field">
              <span>Pharmacist photo (JPEG/PNG, max 120 KB)</span>
              <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (
                    f.size > 120000 ||
                    !["image/jpeg", "image/png"].includes(f.type)
                  ) {
                    fail("Select JPEG/PNG under 120 KB.");
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () =>
                    setP("pharmacistPhoto", String(reader.result));
                  reader.readAsDataURL(f);
                }}
              />
            </label>
            {draft.pharmacistPhoto && (
              <div className="person">
                <img
                  className="avatar big"
                  src={draft.pharmacistPhoto}
                  alt="Pharmacist preview"
                />
                <Button onClick={() => setP("pharmacistPhoto", "")}>
                  Remove photo
                </Button>
              </div>
            )}
          </>
        )}
        {fields === "website" && (
          <>
            <label className="field">
              <span>Store logo (JPEG/PNG, max 120 KB)</span>
              <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (
                    f.size > 120000 ||
                    !["image/jpeg", "image/png"].includes(f.type)
                  ) {
                    fail("Select JPEG/PNG under 120 KB.");
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => setP("logo", String(reader.result));
                  reader.readAsDataURL(f);
                }}
              />
            </label>
            {draft.logo && (
              <div className="person">
                <img
                  className="avatar big"
                  src={draft.logo}
                  alt="Logo preview"
                />
                <Button onClick={() => setP("logo", "")}>Remove logo</Button>
              </div>
            )}
            <Field
              label="Website headline"
              value={draft.tagline}
              onChange={(v) => setP("tagline", v)}
            />
            <label className="field">
              <span>Colour theme</span>
              <select
                value={draft.accent}
                onChange={(e) => setP("accent", e.target.value)}
              >
                <option value="teal">Forest teal</option>
                <option value="blue">Ocean blue</option>
                <option value="purple">Violet</option>
              </select>
            </label>
          </>
        )}
      </div>
      <div className="form-footer">
        <Button kind="primary" type="submit" disabled={busy || !owner}>
          <Check size={17} /> Save changes
        </Button>
      </div>
    </form>
  );
  return (
    <div className="app-shell">
      <aside className={"sidebar " + (mobile ? "open" : "")}>
        <div className="brand">
          <span className="brand-mark">
            <Cross size={25} />
          </span>
          <div>
            <strong>
              Pharma<span>Connect</span>
            </strong>
            <small>PHARMACY WORKSPACE</small>
          </div>
        </div>
        <div className="store-select">
          <span className="store-avatar">{initial}</span>
          <div>
            <b>{s.profile.name}</b>
            <small>{s.profile.type} pharmacy</small>
          </div>
          <ChevronDown size={16} />
          <select
            aria-label="Switch pharmacy"
            value={s.id}
            disabled={busy}
            onChange={(e) => select(e.target.value)}
          >
            {ws.stores.map((x) => (
              <option key={x.id} value={x.id}>
                {x.profile.name}
              </option>
            ))}
          </select>
        </div>
        <div className="nav-label">{t("WORKSPACE", "वर्कस्पेस")}</div>
        <nav>
          {nav.slice(0, 9).map(([id, Icon, en, hi]) => (
            <button
              key={id}
              className={tab === id ? "active" : ""}
              onClick={() => go(id)}
            >
              <Icon size={19} />
              <span>{t(en, hi)}</span>
              {id === "compliance" && progress < 100 && <i />}
            </button>
          ))}
        </nav>
        <div className="nav-label">{t("PLATFORM", "प्लेटफॉर्म")}</div>
        <nav>
          {admin && (
            <button
              onClick={() => {
                if (!unsaved || confirm("Leave without saving your draft?"))
                  location.assign("/admin");
              }}
            >
              <ShieldCheck size={19} />
              <span>{t("Developer console", "डेवलपर कंसोल")}</span>
            </button>
          )}
          {nav.slice(9).map(([id, Icon, en, hi]) => (
            <button
              key={id}
              className={tab === id ? "active" : ""}
              onClick={() => go(id)}
            >
              <Icon size={19} />
              <span>{t(en, hi)}</span>
            </button>
          ))}
        </nav>
        <button className="sidebar-add" onClick={addStore}>
          <Plus size={17} /> {t("Add pharmacy", "स्टोर जोड़ें")}
        </button>
        <div className="sidebar-bottom">
          <div className="pilot-tag">
            <span /> {privatePilot ? "PRIVATE PILOT" : "WORKSPACE"}
          </div>
          <small>Pharmacy management</small>
        </div>
      </aside>
      {mobile && (
        <div className="mobile-overlay" onClick={() => setMobile(false)} />
      )}
      <div className="main-shell">
        <header className="topbar">
          <div className="top-left">
            <button
              className="icon-btn hamburger"
              onClick={() => setMobile(true)}
              aria-label="Open menu"
            >
              <Menu />
            </button>
            <span className="breadcrumb">
              Workspace / <b>{heading}</b>
            </span>
          </div>
          <div className="top-actions">
            <span className={"sync " + (mode === "cloud" ? "" : "local")}>
              <span />
              {mode === "cloud"
                ? busy
                  ? "Saving…"
                  : "Cloud saved"
                : "Local demo"}
            </span>
            <button
              className="btn lang"
              onClick={() =>
                save(
                  { ...ws, language: lang ? "en" : "hi" },
                  "Language updated",
                )
              }
            >
              <Languages size={17} /> {lang ? "EN" : "हिंदी"}
            </button>
            <button
              className="icon-btn bell"
              title="Notifications"
              onClick={() => setModal("notifications")}
            >
              <Bell size={21} />
              <i />
            </button>
            <div className="top-user">
              <span className="avatar">{user.slice(0, 1).toUpperCase()}</span>
              <div>
                <b>{user.split(" ")[0].split("@")[0]}</b>
                <small>{s.role}</small>
              </div>
            </div>
          </div>
        </header>
        <main className="content">
          {mode === "local" && (
            <div className="demo-line">
              <span>
                {t(
                  "Demo only · Use sample data. Changes stay in this browser.",
                  "डेमो · केवल काल्पनिक जानकारी डालें। बदलाव इसी ब्राउज़र में रहेंगे।",
                )}
              </span>
              <button className="link-btn" onClick={() => location.assign("/")}>
                {t("Exit demo", "बाहर जाएँ")}
              </button>
            </div>
          )}
          {["overview", "compliance", "licence"].includes(tab) &&
            notices
              .filter((n) => n.kind !== "upcoming")
              .map((n) => (
                <div className="pc-alert" key={n.kind}>
                  <AlertTriangle size={18} />
                  {n.text}
                </div>
              ))}
          {tab === "overview" && (
            <>
              <div className="welcome">
                <div>
                  <div className="date">
                    <CalendarDays size={15} /> {today()}
                  </div>
                  <h1>
                    {t("Good to see you", "आपका स्वागत है")},{" "}
                    {s.profile.name.split(" ")[0]} 👋
                  </h1>
                  <p>
                    {t(
                      "Here’s what’s happening at your pharmacy today.",
                      "अपने मेडिकल स्टोर की आज की स्थिति देखें।",
                    )}
                  </p>
                </div>
                <div className="actions">
                  <Button onClick={() => go("website")}>
                    <Globe size={17} /> {t("View website", "वेबसाइट देखें")}
                  </Button>
                  <Button
                    kind="primary"
                    disabled={!edit}
                    onClick={() => {
                      setMed({ ...emptyMedicine });
                      setModal("medicine");
                    }}
                  >
                    <Plus size={18} /> {t("Add medicine", "दवा जोड़ें")}
                  </Button>
                </div>
              </div>
              <div className="hero-strip">
                <div>
                  <span className="hero-label">
                    <ShieldCheck size={17} /> WEBSITE & STOCK DISCLOSURE
                  </span>
                  <h2>
                    {s.published
                      ? "Keep your pharmacy information up to date."
                      : "Set up your pharmacy’s website."}
                  </h2>
                  <p>
                    {days > 0
                      ? "Your next stock review is due in " + days + " days."
                      : "Review your stock before publishing."}
                  </p>
                  <Button
                    kind="white"
                    onClick={beginPublish}
                    disabled={!canPublish || s.status !== "Active"}
                  >
                    <RefreshCw size={16} />{" "}
                    {t(
                      "Review & publish stock",
                      "स्टॉक जाँचें और प्रकाशित करें",
                    )}
                  </Button>
                </div>
                <div className="hero-orbit">
                  <div className="orb-ring" />
                  <div className="orbit-card">
                    <span className="hero-icon">
                      <Globe size={32} />
                    </span>
                    <div>
                      <b>
                        {s.published ? "Website published" : "Website draft"}
                      </b>
                      <small>
                        {s.published
                          ? "Last published " + formatDate(s.published.date)
                          : "Ready when you are"}
                      </small>
                    </div>
                    <CheckCircle2 size={22} />
                  </div>
                </div>
              </div>
              <div className="stats-grid">
                <Stat
                  title={t("Total medicines", "कुल दवाइयाँ")}
                  value={s.inventory.length}
                  note="In your draft catalog"
                  icon={Package}
                />
                <Stat
                  title={t("In stock", "उपलब्ध")}
                  value={stock}
                  note={
                    Math.round(
                      (stock / Math.max(1, s.inventory.length)) * 100,
                    ) + "% of catalog available"
                  }
                  icon={CheckCircle2}
                  tone="green"
                />
                <Stat
                  title={t("Low stock", "कम स्टॉक")}
                  value={low}
                  note="10 or fewer units"
                  icon={AlertTriangle}
                  tone="amber"
                />
                <Stat
                  title={t("Website status", "वेबसाइट की स्थिति")}
                  value={
                    s.published && s.status === "Active" ? "Published" : "Draft"
                  }
                  note={
                    s.published
                      ? "Updated " + formatDate(s.published.date)
                      : "Not yet published"
                  }
                  icon={Globe}
                  tone="blue"
                />
              </div>
              <div className="dashboard-grid">
                <Section
                  title="Stock overview"
                  subtitle="Current draft inventory"
                  action={
                    <Button onClick={() => go("inventory")}>
                      View inventory <ArrowUpRight size={15} />
                    </Button>
                  }
                >
                  <div className="stock-chart">
                    <div
                      className="donut"
                      style={{
                        background:
                          "conic-gradient(#0d8c73 0 " +
                          ((stock - low) / Math.max(s.inventory.length, 1)) *
                            100 +
                          "%, #e5a84a " +
                          ((stock - low) / Math.max(1, s.inventory.length)) *
                            100 +
                          "% " +
                          (stock / Math.max(1, s.inventory.length)) * 100 +
                          "%, #dfe5e8 " +
                          (stock / Math.max(1, s.inventory.length)) * 100 +
                          "% 100%)",
                      }}
                    >
                      <div>
                        <strong>{s.inventory.length}</strong>
                        <small>medicines</small>
                      </div>
                    </div>
                    <div className="legend">
                      {[
                        ["#0d8c73", "Healthy stock", stock - low],
                        ["#e5a84a", "Low stock", low],
                        ["#dfe5e8", "Out of stock", s.inventory.length - stock],
                      ].map(([c, l, v]) => (
                        <div key={l}>
                          <span style={{ background: String(c) }} />
                          <p>{l}</p>
                          <b>{v}</b>
                        </div>
                      ))}
                    </div>
                  </div>
                </Section>
                <Section
                  title="Readiness checklist"
                  subtitle="Internal setup progress"
                  action={
                    <button
                      className="link-btn"
                      onClick={() => go("compliance")}
                    >
                      View all
                    </button>
                  }
                >
                  <div className="progress-title">
                    <strong>{progress}%</strong>
                    <span>
                      {complete} of {checks.length} completed
                    </span>
                  </div>
                  <div className="progress">
                    <i style={{ width: progress + "%" }} />
                  </div>
                  <div className="checklist">
                    {checks.slice(0, 4).map((c) => (
                      <button key={c.label} onClick={() => go(c.tab as Tab)}>
                        {c.done ? (
                          <CheckCircle2 size={18} className="green-text" />
                        ) : (
                          <span className="unchecked" />
                        )}
                        <span>{c.label}</span>
                        {!c.done && (
                          <ChevronDown size={15} className="rotate" />
                        )}
                      </button>
                    ))}
                  </div>
                  <p className="tiny">Not a government certification.</p>
                </Section>
              </div>
              <Section
                title="Medicine inventory"
                subtitle="Recently listed items"
                action={
                  <Button onClick={() => go("inventory")}>
                    All medicines <ArrowUpRight size={15} />
                  </Button>
                }
              >
                {table(s.inventory.slice(0, 5), true)}
              </Section>
            </>
          )}
          {tab === "inventory" && (
            <>
              <div className="page-heading">
                <div>
                  <h1>{t("Medicine inventory", "दवा स्टॉक")}</h1>
                  <p>Manage draft stock, then publish a reviewed snapshot.</p>
                </div>
                <div className="actions">
                  <Button
                    onClick={() =>
                      download(
                        "medicine-stock.csv",
                        toCSV(s.inventory),
                        "text/csv",
                      )
                    }
                  >
                    <Download size={17} /> Export CSV
                  </Button>
                  <Button disabled={!edit} onClick={() => setModal("import")}>
                    <Upload size={17} /> Import Excel / CSV
                  </Button>
                  <Button
                    kind="primary"
                    disabled={!edit}
                    onClick={() => {
                      setMed({ ...emptyMedicine });
                      setModal("medicine");
                    }}
                  >
                    <Plus size={17} /> {t("Add medicine", "दवा जोड़ें")}
                  </Button>
                </div>
              </div>
              {owner &&
                (pro ? (
                  <ReviewReport
                    key={s.id + s.revision}
                    s={s}
                    local={mode === "local"}
                    hi={lang}
                    download={download}
                  />
                ) : (
                  <div className="pc-report-promo">
                    <b>
                      {t(
                        "Plan reorders and flag expiring batches with Professional.",
                        "Professional में कम स्टॉक और एक्सपायरी रिपोर्ट देखें।",
                      )}
                    </b>
                    <Button onClick={() => go("billing")}>
                      {t("Compare plans", "प्लान देखें")}
                    </Button>
                  </div>
                ))}
              <div className="stats-grid three">
                <Stat
                  title="Total items"
                  value={s.inventory.length}
                  note="Draft catalog"
                  icon={Package}
                />
                <Stat
                  title={t("In stock", "उपलब्ध")}
                  value={stock}
                  note="Quantity above zero"
                  icon={CheckCircle2}
                />
                <Stat
                  title="Out of stock"
                  value={s.inventory.length - stock}
                  note="Zero or expired"
                  icon={AlertTriangle}
                  tone="amber"
                />
              </div>
              <Section
                title="All medicines"
                subtitle="Changes are unpublished until you review & publish."
                action={
                  <Button
                    kind="primary"
                    onClick={beginPublish}
                    disabled={!canPublish || s.status !== "Active"}
                  >
                    <Globe size={16} />{" "}
                    {t("Publish stock", "स्टॉक प्रकाशित करें")}
                  </Button>
                }
              >
                <div className="filterbar">
                  <label className="search">
                    <Search size={18} />
                    <input
                      placeholder="Search name, brand or strength…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    <option value="available">In stock</option>
                    <option value="low">Low stock</option>
                    <option value="out">Out of stock</option>
                  </select>
                </div>
                {table(visible)}
                <p className="tiny">
                  Showing {visible.length} of {s.inventory.length} medicines
                </p>
              </Section>
            </>
          )}
          {tab === "website" && (
            <>
              <div className="page-heading">
                <div>
                  <h1>{t("My pharmacy website", "मेरी वेबसाइट")}</h1>
                  <p>Customize and publish a patient-facing disclosure page.</p>
                </div>
                <div className="actions">
                  {isLive && (
                    <a
                      className="btn outline"
                      href={previewUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink size={17} /> Open website
                    </a>
                  )}
                  <Button
                    kind="primary"
                    disabled={!owner || s.status !== "Active"}
                    onClick={beginPublish}
                  >
                    <Globe size={17} /> Publish website
                  </Button>
                </div>
              </div>
              {draftPage && (
                <section className="panel studio-panel">
                  <div className="pc-heading">
                    <h2>
                      {draft.type === "Retail"
                        ? t("Retail templates", "मेडिकल स्टोर टेम्पलेट")
                        : t("Hospital templates", "अस्पताल टेम्पलेट")}
                    </h2>
                    <Tag>{pro ? "Professional" : "Basic"}</Tag>
                  </div>
                  <p>
                    {t(
                      "Preview any design. Save your choice, then publish to update the shared link.",
                      "कोई भी डिज़ाइन देखें। चुनाव सेव करें और वेबसाइट अपडेट करने के लिए प्रकाशित करें।",
                    )}
                  </p>
                  <DesignPicker
                    key={s.id + draft.type}
                    page={draftPage}
                    hi={lang}
                    pro={pro}
                    selected={displayDesign(draft.type, draft.design, pro)}
                    readOnly={!owner || busy}
                    choose={(design) => setP("design", design)}
                    upgrade={() => go("billing")}
                  />
                  <VisitorTools
                    profile={draft}
                    hi={lang}
                    enabled={pro}
                    disabled={!owner || busy}
                    upgrade={() => go("billing")}
                    change={(patch) => {
                      dirty(true);
                      setDraft((d) => ({ ...d, ...patch }));
                    }}
                  />
                  {unsaved && (
                    <div className="pc-draft-actions">
                      <span>{t("Unpublished changes", "बदलाव बाकी हैं")}</span>
                      <Button
                        disabled={
                          busy ||
                          !owner ||
                          !!draft.counters?.some((c) =>
                            Object.values(c).some((v) => !v.trim()),
                          )
                        }
                        kind="primary"
                        onClick={async () => {
                          if (
                            await update(
                              { ...s, profile: draft },
                              "Template saved. Publish website to go live.",
                            )
                          )
                            dirty(false);
                        }}
                      >
                        {t("Save draft", "ड्राफ्ट सेव करें")}
                      </Button>
                    </div>
                  )}
                </section>
              )}
              <div className="dashboard-grid website-grid">
                <div>
                  <Section title="Website details" subtitle="Unique store URL">
                    <div className="url-field">
                      <Globe size={18} />
                      <input readOnly value={previewUrl} />
                      <button
                        className="icon-btn"
                        onClick={() => copy(previewUrl)}
                        title="Copy URL"
                      >
                        <Copy size={17} />
                      </button>
                    </div>
                    {!s.published && owner && (
                      <form
                        className="slug-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const value = new FormData(e.currentTarget).get(
                            "slug",
                          );
                          if (!slugSchema.safeParse(value).success)
                            return fail(
                              "Choose 3–63 letters, digits or single hyphens. Avoid reserved names.",
                            );
                          commit("slug", value, "Website address saved");
                        }}
                      >
                        <label className="field">
                          Store URL name
                          <input
                            key={s.slug}
                            name="slug"
                            defaultValue={s.slug}
                            required
                            minLength={3}
                            maxLength={63}
                          />
                        </label>
                        <Button type="submit" disabled={busy}>
                          Save address
                        </Button>
                      </form>
                    )}
                    <p className="tiny">
                      {s.published
                        ? "The address is locked to preserve printed QR codes."
                        : "Choose an address before first publication."}
                    </p>
                    <div className="notice-line">
                      {s.published ? (
                        <Tag>Published {formatDate(s.published.date)}</Tag>
                      ) : (
                        <Tag tone="muted">Not published</Tag>
                      )}
                      <span className="tiny">
                        {mode === "local"
                          ? "Local preview only."
                          : privatePilot
                            ? "Private pilot. Access is restricted."
                            : "Published pages can be viewed without signing in."}
                      </span>
                    </div>
                  </Section>
                  <Section
                    title="Appearance"
                    subtitle="Changes apply at next publication"
                  >
                    {profileForm("website")}
                  </Section>
                </div>
                <Section
                  title="Website preview"
                  subtitle="Current draft appearance"
                  action={
                    <div className="seg">
                      <button
                        className={previewMode === "desktop" ? "on" : ""}
                        onClick={() => setPreviewMode("desktop")}
                        title="Desktop"
                      >
                        <Monitor size={17} />
                      </button>
                      <button
                        className={previewMode === "mobile" ? "on" : ""}
                        onClick={() => setPreviewMode("mobile")}
                        title="Mobile"
                      >
                        <Smartphone size={17} />
                      </button>
                    </div>
                  }
                >
                  <div className={"preview-box " + previewMode}>
                    <StoreView
                      embedded
                      slug={s.slug}
                      snapshot={
                        draftPage ||
                        project(
                          {
                            id: "new",
                            date: new Date().toISOString(),
                            items: [],
                            profile: s.profile,
                          },
                          s.rules.days,
                          s.rules.prices,
                          pro,
                        )
                      }
                      hindi={lang}
                      key={draft.design + String(lang)}
                    />
                  </div>
                </Section>
              </div>
            </>
          )}
          {(tab === "profile" || tab === "licence" || tab === "pharmacist") && (
            <>
              <div className="page-heading">
                <div>
                  <h1>
                    {tab === "profile"
                      ? "Store profile"
                      : tab === "licence"
                        ? "Drug licence"
                        : "Registered pharmacist"}
                  </h1>
                  <p>
                    Record accurate information for your pharmacy and website.
                  </p>
                </div>
                <Tag tone="muted">Draft editable</Tag>
              </div>
              <Section
                title={
                  tab === "profile"
                    ? "Business details"
                    : tab === "licence"
                      ? "Licence details"
                      : "Pharmacist information"
                }
                subtitle="Review information before it is published."
              >
                {profileForm(tab)}
              </Section>
              {tab === "licence" && owner && (
                <Section
                  title="Private licence document"
                  subtitle="Only visible to the owner. PDF, PNG or JPEG, up to 500 KB."
                >
                  <p className="tiny">
                    {mode === "local"
                      ? "Real documents are disabled in demo mode."
                      : "Internal review · " + (s.verification || "Pending")}
                  </p>
                  <input
                    type="file"
                    disabled={mode === "local" || busy || !owner}
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 500000)
                        return fail("Maximum upload size is 500 KB");
                      const reader = new FileReader();
                      reader.onload = () =>
                        commit(
                          "document",
                          { name: f.name, content: reader.result },
                          "Document saved",
                        );
                      reader.readAsDataURL(f);
                    }}
                  />
                  {s.document && (
                    <Button
                      onClick={async () =>
                        fileLink(
                          s.document,
                          (await api("document/" + s.id)).result,
                        )
                      }
                    >
                      Download {s.document}
                    </Button>
                  )}
                </Section>
              )}
              <div className="info-banner">
                <ShieldCheck size={21} />
                <div>
                  <b>Privacy & accuracy</b>
                  <p>
                    Only enter authorized public contact and registration
                    details. No patient records or prescriptions are collected.
                  </p>
                </div>
              </div>
            </>
          )}
          {tab === "compliance" && (
            <>
              <div className="page-heading">
                <div>
                  <h1>Readiness checklist</h1>
                  <p>
                    Internal assessment for pharmacy website and stock
                    disclosure.
                  </p>
                </div>
                <Button
                  kind="primary"
                  onClick={beginPublish}
                  disabled={!canPublish || s.status !== "Active"}
                >
                  <RefreshCw size={17} /> Review & publish
                </Button>
              </div>
              <div className="info-banner">
                <AlertTriangle size={22} />
                <div>
                  <b>Regulatory confirmation pending</b>
                  <p>
                    These are internal checks, not official FSDA certification.
                    Confirm applicable government requirements and URL rules
                    before commercial use.
                  </p>
                </div>
              </div>
              <div className="dashboard-grid">
                <Section
                  title="Setup progress"
                  subtitle={complete + " of " + checks.length + " completed"}
                >
                  <div className="progress-title">
                    <strong>{progress}%</strong>
                    <span>Readiness</span>
                  </div>
                  <div className="progress">
                    <i style={{ width: progress + "%" }} />
                  </div>
                  <div className="checklist">
                    {checks.map((c) => (
                      <button key={c.label} onClick={() => go(c.tab as Tab)}>
                        {c.done ? (
                          <CheckCircle2 className="green-text" size={20} />
                        ) : (
                          <span className="unchecked" />
                        )}
                        <span>{c.label}</span>
                        <Tag tone={c.done ? "good" : "warn"}>
                          {c.done ? "Done" : "Review"}
                        </Tag>
                      </button>
                    ))}
                  </div>
                </Section>
                <Section
                  title="Stock review"
                  subtitle={s.rules.days + "-day review cadence"}
                >
                  <div className="review-date">
                    <CalendarDays size={32} />
                    <strong>
                      {days ? days + " days remaining" : "Review due"}
                    </strong>
                    <p>Last published: {formatDate(s.published?.date || "")}</p>
                  </div>
                  <Button
                    onClick={beginPublish}
                    kind="primary"
                    disabled={!canPublish || s.status !== "Active"}
                  >
                    <CheckCircle2 size={17} /> Confirm stock review
                  </Button>
                  <p className="tiny">
                    A review always requires a human confirmation. No artificial
                    update dates.
                  </p>
                </Section>
              </div>
              <Section title="Review policy">
                <p>
                  {s.rules.version} · {s.rules.source} · {s.rules.verification}{" "}
                  · {s.rules.date} · {s.rules.days} days
                </p>
              </Section>
              <Section
                title="Publication history"
                subtitle="Recorded stock publication events"
              >
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Published date</th>
                        <th>Medicine count</th>
                        <th>Event</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.history.map((h, i) => (
                        <tr key={i}>
                          <td>{formatDate(h.date)}</td>
                          <td>{h.count}</td>
                          <td>{h.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!s.history.length && (
                    <div className="no-data">No publication history yet.</div>
                  )}
                </div>
              </Section>
            </>
          )}
          {tab === "qr" && (
            <>
              <div className="page-heading">
                <div>
                  <h1>QR & signage</h1>
                  <p>
                    Generate a scannable QR that links to the store’s unique
                    page.
                  </p>
                </div>
              </div>
              <div className="dashboard-grid">
                <Section
                  title={
                    mode === "local"
                      ? "Sample counter poster"
                      : "Printable counter poster"
                  }
                >
                  <div className="qr-poster">
                    <span className="brand-mark">
                      <Cross />
                    </span>
                    <h2>
                      {mode === "local"
                        ? "Sharma Medical Store · Demo"
                        : s.published?.profile.name || s.profile.name}
                    </h2>
                    <p>हमारी वेबसाइट देखें · Scan to view</p>
                    {isLive ? (
                      <div
                        className="qr-image"
                        dangerouslySetInnerHTML={{ __html: qr() }}
                      />
                    ) : (
                      <p>Publish and activate the store first.</p>
                    )}
                    <strong>Medicine stock • Licence • Pharmacist</strong>
                    <small>{qrUrl}</small>
                    <span className="tiny">Powered by PharmaConnect</span>
                  </div>
                </Section>
                <Section
                  title="QR code assets"
                  subtitle="Print or share after publication"
                >
                  <div className="url-field">
                    <Globe size={18} />
                    <input readOnly value={qrUrl} />
                    <button
                      className="icon-btn"
                      title="Copy"
                      onClick={() => copy(qrUrl)}
                    >
                      <Copy size={17} />
                    </button>
                  </div>
                  <div className="stack-actions">
                    <Button
                      kind="primary"
                      disabled={!isLive}
                      onClick={async () => {
                        fileLink(s.slug + "-qr.png", await qrPNG(qrUrl));
                        if (owner) commit("qr", true, "QR generated");
                      }}
                    >
                      Download QR PNG
                    </Button>
                    <Button
                      disabled={!isLive}
                      onClick={() => {
                        download(s.slug + "-qr.svg", qr(), "image/svg+xml");
                        if (owner) commit("qr", true, "QR generated");
                      }}
                    >
                      Download QR SVG
                    </Button>
                    <Button
                      disabled={!isLive}
                      onClick={() => {
                        document.body.classList.remove("sticker");
                        window.print();
                      }}
                    >
                      A4 poster / save PDF
                    </Button>
                    <Button
                      disabled={!isLive}
                      onClick={() => {
                        document.body.classList.add("sticker");
                        window.print();
                      }}
                    >
                      Print counter sticker
                    </Button>
                  </div>
                  <div className="info-banner">
                    <CircleHelp size={20} />
                    <p>
                      {mode === "local"
                        ? "Demo QR opens the public sample. Your edits stay in this browser."
                        : privatePilot
                          ? "Private site. Scanning this QR requires authorized access."
                          : "Scan and check the published link on another device before printing."}{" "}
                      {s.published ? "" : "Publish this store first."}
                    </p>
                  </div>
                </Section>
              </div>
            </>
          )}
          {tab === "admin" && (
            <>
              <div className="page-heading">
                <div>
                  <h1>Store management</h1>
                  <p>
                    Manage your pharmacies, review staff access and get support.
                  </p>
                </div>
                <Button kind="primary" onClick={addStore}>
                  <Plus size={17} /> Register pharmacy
                </Button>
              </div>
              <div className="stats-grid three">
                <Stat
                  title="Total stores"
                  value={ws.stores.length}
                  note="Your workspace"
                  icon={StoreIcon}
                />
                <Stat
                  title="Published websites"
                  value={
                    ws.stores.filter(
                      (x) => x.published && x.status === "Active",
                    ).length
                  }
                  note="Published snapshots"
                  icon={Globe}
                />
                <Stat
                  title="Pending setup"
                  value={ws.stores.filter((x) => !x.published).length}
                  note="Not published"
                  icon={Clock}
                  tone="amber"
                />
              </div>
              <Section
                title="All pharmacies"
                subtitle="Switch into a store to manage its independent inventory."
              >
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Pharmacy</th>
                        <th>Type</th>
                        <th>Plan</th>
                        <th>Website</th>
                        <th>Manage</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ws.stores.map((x) => (
                        <tr key={x.id}>
                          <td>
                            <b>{x.profile.name}</b>
                            <small className="block">
                              {x.profile.city || "Location not set"}
                            </small>
                          </td>
                          <td>{x.profile.type}</td>
                          <td>
                            <Tag tone="muted">
                              {professional(x) ? "Professional" : "Basic"}
                            </Tag>
                          </td>
                          <td>
                            <Tag
                              tone={
                                x.published && x.status === "Active"
                                  ? "good"
                                  : "warn"
                              }
                            >
                              {x.status === "Paused"
                                ? "Paused"
                                : x.published
                                  ? "Published"
                                  : "Draft"}
                            </Tag>
                          </td>
                          <td>
                            <div className="actions">
                              <Button
                                disabled={busy}
                                onClick={() => select(x.id)}
                              >
                                Open
                              </Button>
                              <Button
                                disabled={
                                  busy ||
                                  x.role !== "Owner" ||
                                  x.notes === "Platform suspension"
                                }
                                onClick={() =>
                                  commit(
                                    "status",
                                    x.status === "Active" ? "Paused" : "Active",
                                    "Store status updated",
                                    { id: x.id, rev: x.revision },
                                  )
                                }
                              >
                                {x.notes === "Platform suspension"
                                  ? "Suspended by platform"
                                  : x.status === "Active"
                                    ? "Pause"
                                    : "Activate"}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
              <Extras s={s} commit={commit} mode={mode} />
            </>
          )}
          {tab === "billing" && (
            <>
              <div className="page-heading">
                <div>
                  <h1>Plans & billing</h1>
                  <p>
                    {t(
                      "Choose a plan for this pharmacy. Personal testing costs ₹0.",
                      "इस फ़ार्मेसी का प्लान चुनें। निजी परीक्षण में शुल्क ₹0 है।",
                    )}
                  </p>
                </div>
                <Tag>{pro ? "Professional" : "Basic"} plan</Tag>
              </div>
              {s.declineReason && (
                <p className="panel" role="status">
                  Plan request declined · {s.declineReason}
                </p>
              )}
              <div className="plan-grid pc-plan-grid">
                {(["Basic", "Professional"] as const).map((plan) => {
                  const premium = plan === "Professional",
                    current = premium === pro;
                  return (
                    <div
                      className={"panel plan " + (current ? "selected" : "")}
                      key={plan}
                    >
                      <h2>{plan}</h2>
                      <b>
                        ₹{rates[plan]} /{" "}
                        {t("30 days · proposed", "30 दिन · प्रस्तावित")}
                      </b>
                      <p>
                        {premium
                          ? t(
                              "All 10 designs, notices, a service directory and stock review reports.",
                              "सभी 10 डिज़ाइन, सूचना, काउंटर सूची और स्टॉक रिपोर्ट।",
                            )
                          : t(
                              "4 templates, stock search, directions, contact and QR.",
                              "4 टेम्पलेट, स्टॉक खोज, रास्ता, संपर्क और QR।",
                            )}
                      </p>
                      {premium && pro && s.planUntil && (
                        <b>
                          {t("Active until ", "समाप्ति ")}
                          {formatDate(s.planUntil)}
                        </b>
                      )}
                      <Button
                        kind="outline"
                        disabled={
                          busy ||
                          !owner ||
                          !!s.requested ||
                          (current && !premium) ||
                          mode === "local"
                        }
                        onClick={() =>
                          commit("request", plan, "Request saved for approval")
                        }
                      >
                        {s.requested === plan
                          ? "Requested"
                          : current && !premium
                            ? "Current plan"
                            : current
                              ? "Request renewal"
                              : "Request " + plan}
                      </Button>
                    </div>
                  );
                })}
              </div>
              <div className="panel">
                <p>
                  {t(
                    "Each Professional approval adds 30 days. On expiry, the website returns to a Basic design at the same URL. No payment is taken here.",
                    "Professional की मंज़ूरी पर 30 दिन मिलते हैं। अवधि पूरी होने पर उसी लिंक पर Basic डिज़ाइन दिखेगा। यहाँ भुगतान नहीं लिया जाता।",
                  )}
                </p>
                {s.requested && (
                  <div className="pc-draft-actions">
                    <b>{s.requested} · Awaiting approval</b>
                    {owner && (
                      <Button
                        disabled={busy}
                        onClick={() =>
                          commit("request", "", "Request cancelled")
                        }
                      >
                        Cancel request
                      </Button>
                    )}
                    {admin && (
                      <a className="btn primary" href="/admin">
                        Review in developer console
                      </a>
                    )}
                  </div>
                )}
                <div className="pc-draft-actions">
                  <Button onClick={() => go("website")}>Choose template</Button>
                </div>
              </div>
              <PlanComparison hi={lang} />
              <div className="info-banner">
                <CreditCard />
                <div>
                  <b>
                    {s.payments.length
                      ? "Payment history"
                      : "No payments recorded"}
                  </b>
                  {s.payments.map((p) => (
                    <p key={p.ref}>
                      {formatDate(p.date)} · {p.ref} · {currency(p.amount)}{" "}
                      <Button
                        onClick={() =>
                          download(
                            "payment-receipt.txt",
                            [
                              "PharmaConnect payment receipt",
                              s.profile.name,
                              p.ref,
                              formatDate(p.date),
                              currency(p.amount),
                              "Manual payment record. This receipt is not a GST tax invoice.",
                            ].join("\n"),
                          )
                        }
                      >
                        Receipt
                      </Button>
                    </p>
                  ))}
                  <p>
                    Prices are illustrative. Automatic payments and tax invoices
                    are unavailable.
                  </p>
                </div>
              </div>
            </>
          )}
          {tab === "settings" && (
            <>
              <div className="page-heading">
                <div>
                  <h1>Settings</h1>
                  <p>Workspace preferences and deployment information.</p>
                </div>
              </div>
              <Section title="Workspace preferences">
                {mode === "cloud" ? (
                  <a className="btn outline" href={signOut}>
                    Sign out
                  </a>
                ) : (
                  <div className="actions">
                    <Button onClick={() => location.assign("/")}>
                      Leave demo
                    </Button>
                    <Button
                      onClick={() => {
                        if (
                          window.confirm("Clear demo changes in this browser?")
                        ) {
                          localStorage.removeItem("pc-demo-v2");
                          location.reload();
                        }
                      }}
                    >
                      Reset demo
                    </Button>
                  </div>
                )}
                <div className="setting-row">
                  <div>
                    <b>Display language</b>
                    <p>Dashboard navigation and key labels</p>
                  </div>
                  <select
                    value={ws.language}
                    onChange={(e) =>
                      save(
                        { ...ws, language: e.target.value as "en" | "hi" },
                        "Language updated",
                      )
                    }
                  >
                    <option value="en">English</option>
                    <option value="hi">हिंदी</option>
                  </select>
                </div>
                <div className="setting-row">
                  <div>
                    <b>Data storage</b>
                    <p>
                      {mode === "cloud"
                        ? "Owner-scoped hosted database"
                        : "Browser-local demo; changes stay on this browser"}
                    </p>
                  </div>
                  <Tag tone={mode === "cloud" ? "good" : "warn"}>
                    {mode === "cloud" ? "Cloud" : "Local"}
                  </Tag>
                </div>
                <div className="setting-row">
                  <div>
                    <b>Backup workspace</b>
                    <p>Export your pharmacy data as JSON.</p>
                  </div>
                  <Button
                    onClick={() =>
                      download(
                        "pharmaconnect-backup.json",
                        JSON.stringify(ws, null, 2),
                        "application/json",
                      )
                    }
                  >
                    <Download size={17} /> Export backup
                  </Button>
                </div>
              </Section>
              {admin && (
                <a className="btn outline" href="/admin">
                  Developer console & launch checklist
                </a>
              )}
            </>
          )}
          {tab === "home" && (
            <>
              <div className="marketing-hero">
                <div className="hero-label">
                  <Cross size={18} /> PHARMACONNECT
                </div>
                <h1>
                  One platform.
                  <br />
                  Every pharmacy, online.
                </h1>
                <p>
                  Build a dedicated pharmacy information website, manage stock
                  disclosures and generate a QR code from a simple workspace.
                </p>
                <div className="actions">
                  <Button kind="white" onClick={addStore}>
                    <Plus size={18} />{" "}
                    {mode === "local"
                      ? "Add sample pharmacy"
                      : "Register your pharmacy"}
                  </Button>
                  <Button onClick={() => go("website")}>
                    Explore website preview
                  </Button>
                </div>
              </div>
              <div className="stats-grid three">
                <Stat
                  title="Independent website"
                  value="Unique"
                  note="For every registered pharmacy"
                  icon={Globe}
                />
                <Stat
                  title="Stock updates"
                  value="Weekly"
                  note="Human-reviewed publication"
                  icon={Package}
                />
                <Stat
                  title="Counter signage"
                  value="QR"
                  note="A unique website link"
                  icon={QrCode}
                />
              </div>
              <div className="info-banner">
                <ShieldCheck />
                <p>
                  PharmaConnect publishes pharmacy information. Government
                  approval has not been obtained.
                </p>
              </div>
            </>
          )}
          <footer className="app-footer">
            <span>
              PharmaConnect · {privatePilot ? "Private pilot" : "Workspace"}
            </span>
            <span>Information service · No government affiliation</span>
          </footer>
        </main>
      </div>
      {error && (
        <div role="alert" className="toast fault">
          {error}
          <button className="icon-btn" onClick={() => fail("")}>
            <X />
          </button>
        </div>
      )}
      {!error && notice && (
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          {notice}
          <button className="icon-btn" onClick={() => setNotice("")}>
            <X size={16} />
          </button>
        </div>
      )}
      {modal === "medicine" && (
        <Modal
          title={med.id ? "Edit medicine" : "Add medicine"}
          close={() => setModal(null)}
        >
          <form onSubmit={saveMed}>
            <div className="form-grid">
              {(
                [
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
                ] as const
              ).map((k) => (
                <Field
                  key={k}
                  label={
                    {
                      name: "Medicine name",
                      brand: "Brand name",
                      generic: "Generic name",
                      manufacturer: "Manufacturer",
                      strength: "Strength",
                      form: "Dosage form",
                      quantity: "Quantity",
                      mrp: "MRP (₹)",
                      ptr: "PTR (₹)",
                      ptc: "PTC (₹)",
                      expiry: "Expiry (YYYY-MM)",
                      batch: "Batch number",
                    }[k]
                  }
                  value={med[k]}
                  required={k === "name" || k === "quantity"}
                  type={
                    ["quantity", "mrp", "ptr", "ptc"].includes(k)
                      ? "number"
                      : "text"
                  }
                  onChange={(v) =>
                    setMed((x) => ({
                      ...x,
                      [k]: ["quantity", "mrp", "ptr", "ptc"].includes(k)
                        ? Number(v)
                        : v,
                    }))
                  }
                />
              ))}
            </div>
            <div className="form-footer">
              <Button onClick={() => setModal(null)}>Cancel</Button>
              <Button kind="primary" type="submit" disabled={busy}>
                Save medicine
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {modal === "remove" && (
        <Modal title="Delete medicine?" close={() => setModal(null)}>
          <p>
            Remove {med.name} from the draft inventory? Published stock does not
            change until you republish.
          </p>
          <div className="form-footer">
            <Button onClick={() => setModal(null)}>Cancel</Button>
            <Button
              kind="danger-btn"
              disabled={busy}
              onClick={async () => {
                if (
                  await update(
                    {
                      ...s,
                      inventory: s.inventory.filter((x) => x.id !== med.id),
                    },
                    "Medicine removed from draft",
                  )
                )
                  setModal(null);
              }}
            >
              Delete medicine
            </Button>
          </div>
        </Modal>
      )}
      {modal === "import" && (
        <Modal title="Import medicine inventory" close={() => setModal(null)}>
          <Importer
            existing={s.inventory}
            busy={busy}
            apply={async (items) => {
              if (await commit("inventory", items, "Imported draft stock"))
                setModal(null);
            }}
          />
        </Modal>
      )}
      {modal === "new" && (
        <Modal title="Register a pharmacy" close={() => setModal(null)}>
          <p>
            Create an independent store workspace. Complete licence, pharmacist
            and stock information after registration.
          </p>
          <form onSubmit={createStore}>
            <div className="form-grid">
              <Field
                label="Store name"
                value={newProfile.name}
                onChange={(v) => setN("name", v)}
                required
              />
              <label className="field">
                <span>Type</span>
                <select
                  value={newProfile.type}
                  onChange={(e) => setN("type", e.target.value)}
                >
                  <option>Retail</option>
                  <option>Hospital</option>
                </select>
              </label>
              <Field
                label="Owner name"
                value={newProfile.owner}
                onChange={(v) => setN("owner", v)}
              />
              <Field
                label="Phone"
                value={newProfile.phone}
                onChange={(v) => setN("phone", v)}
              />
              <Field
                label="Address"
                value={newProfile.address}
                onChange={(v) => setN("address", v)}
              />
              <Field
                label="City"
                value={newProfile.city}
                onChange={(v) => setN("city", v)}
              />
            </div>
            <div className="form-footer">
              <Button onClick={() => setModal(null)}>Cancel</Button>
              <Button kind="primary" disabled={busy} type="submit">
                Create pharmacy
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {modal === "publish" && (
        <Modal title="Review & publish stock" close={() => setModal(null)}>
          <p>
            {stockOnly
              ? "Only stock will change. The approved website profile stays as published."
              : "This publishes your current draft profile and inventory together."}{" "}
            {mode === "local" ? "This is a local demo." : ""}
          </p>
          <div className="review-summary">
            <b>{reviewed.profile.name}</b>
            <p>
              {s.inventory.length} medicines · {stock} in stock ·{" "}
              {s.inventory.length - stock} out of stock
            </p>
            {ready(reviewed).map((c) => (
              <p key={c.label}>
                <AlertTriangle size={15} /> {c.label}
              </p>
            ))}
          </div>
          <label className="check confirm">
            <input
              type="checkbox"
              checked={confirmReview}
              onChange={(e) => setConfirmReview(e.target.checked)}
            />{" "}
            I have reviewed the actual stock and pharmacy information. I
            understand this does not certify legal compliance.
          </label>
          <div className="form-footer">
            <Button onClick={() => setModal(null)}>Cancel</Button>
            <Button
              kind="primary"
              disabled={
                !confirmReview ||
                busy ||
                s.status === "Paused" ||
                ready(reviewed).length > 0
              }
              onClick={performPublish}
            >
              <Globe size={17} /> Publish snapshot
            </Button>
          </div>
        </Modal>
      )}
      {modal === "notifications" && (
        <Modal title="Notifications" close={() => setModal(null)}>
          {notices.map((n) => (
            <p className="pc-alert" key={n.kind}>
              {n.text}
            </p>
          ))}
          <div className="checklist static">
            <div>
              <Clock size={20} />
              <span>
                {days ? days + " days until stock review" : "Stock review due"}
              </span>
            </div>
            {checks
              .filter((c) => !c.done)
              .map((c) => (
                <div key={c.label}>
                  <AlertTriangle size={18} />
                  <span>{c.label}</span>
                </div>
              ))}
            <div>
              <ShieldCheck size={18} />
              <span>FSDA written clarification pending</span>
            </div>
          </div>
          <p className="tiny">
            {mode === "local"
              ? "Demo reminders appear here only."
              : "Email delivery depends on your deployment settings."}
          </p>
        </Modal>
      )}
    </div>
  );
}
