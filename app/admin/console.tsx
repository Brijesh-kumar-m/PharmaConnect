"use client";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  ChevronDown,
  CircleHelp,
  Crown,
  FileCheck,
  Globe,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { api } from "../extras";
import { activePlan, professional, subscriptionDays } from "../../lib/designs";
import { formatDate, ist, type Store } from "../../lib/pharma";
import { signOut } from "../../lib/config";
type Row = Pick<
  Store,
  | "id"
  | "slug"
  | "status"
  | "verification"
  | "plan"
  | "planUntil"
  | "tickets"
  | "requested"
  | "rules"
> & {
  rev: number;
  suspended: boolean;
  name: string;
  type: Store["profile"]["type"];
  licenceExpiry: string;
  hasDocument: boolean;
  published: string | null;
};
const eventLabels: Record<string, string> = {
  moderate: "Website status changed",
  verify: "Review changed",
  rules: "Checklist updated",
  approve: "Plan approved",
  decline: "Plan declined",
  payment: "Payment recorded",
  "payment.test": "Razorpay test payment verified",
  "checkout.test": "Test checkout opened",
  "checkout.cancelled": "Test checkout cancelled",
  resolve: "Ticket resolved",
};
type Entry = { event: string; slug: string; created: string };
const openTickets = (r: Row) => r.tickets.filter((t) => !t.closed);
const state = (r: Row) =>
  r.status === "Paused" ? "Paused" : r.published ? "Live" : "Draft";
const reviewDue = (r: Row) =>
  !r.licenceExpiry || r.licenceExpiry <= ist(Date.now() + 30 * 86400000);
const queues = [
  ["All pharmacies", Building2, (_: Row) => true],
  ["Live sites", Globe, (r: Row) => state(r) === "Live"],
  ["Professional", Crown, (r: Row) => activePlan(r) === "Professional"],
  ["Plan requests", Activity, (r: Row) => !!r.requested],
  [
    "Review needed",
    FileCheck,
    (r: Row) => r.verification !== "Reviewed" || reviewDue(r),
  ],
  ["Need support", CircleHelp, (r: Row) => openTickets(r).length > 0],
  ["Hospital plan", Building2, (r: Row) => activePlan(r) === "Hospital"],
] as const;
export default function Console({
  testing,
  payments,
}: {
  testing: boolean;
  payments: { test: boolean; webhook: boolean };
}) {
  const [rows, setRows] = useState<Row[] | null>(null),
    [queue, filter] = useState(0),
    [kind, setKind] = useState(""),
    [status, setStatus] = useState(""),
    [term, search] = useState(""),
    [busy, wait] = useState(true),
    [error, fail] = useState(""),
    [message, notify] = useState("");
  const [history, showHistory] = useState<Entry[]>([]);
  const [checking, setChecking] = useState(false);
  const [connection, setConnection] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  async function checkKeys() {
    setChecking(true);
    setConnection(null);
    try {
      const check = await api("payments/connection", {});
      if (!check.connected) throw Error("Connection unavailable.");
      setConnection({
        ok: true,
        text: "Test keys verified. No payment or order was created.",
      });
    } catch (e) {
      setConnection({
        ok: false,
        text:
          e instanceof Error ? e.message : "Could not verify the test keys.",
      });
    } finally {
      setChecking(false);
    }
  }
  async function run(job?: () => Promise<void>) {
    wait(true);
    fail("");
    notify("");
    try {
      if (job) await job();
      const [data, log] = await Promise.all([
        api("platform"),
        api("platform/history"),
      ]);
      if (!data) {
        window.location.replace("/login");
        return;
      }
      setRows(data.result);
      showHistory(log?.result || []);
      if (job) notify("Changes saved. The pharmacy record has been updated.");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Refresh and try again.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void run();
  }, []);
  async function op(r: Row, action: string, value: unknown) {
    if (busy) return;
    await run(async () => {
      await api("workspace", { action, store: r.id, rev: r.rev, value });
    });
  }
  const matches =
    rows?.filter(
      (r) =>
        queues[queue][2](r) &&
        (!kind || kind === r.type) &&
        (!status || status === state(r)) &&
        (r.name + " " + r.slug)
          .toLowerCase()
          .includes(term.toLowerCase().trim()),
    ) ?? [];
  return (
    <main className="ops">
      <header>
        <div className="ops-wrap">
          <strong>
            <ShieldCheck /> PharmaConnect
          </strong>
          <a href="/">
            <ArrowLeft size={16} /> Owner workspace
          </a>
          <a href={signOut}>Sign out</a>
        </div>
      </header>
      <div className="ops-wrap">
        <div className="ops-title">
          <div>
            <small>PLATFORM ADMINISTRATION</small>
            <h1>Developer console</h1>
            <p>
              {testing
                ? "Personal testing · Charges disabled"
                : "Platform operations"}{" "}
              · <a href="/templates">Templates</a> ·{" "}
              <a href="/pricing">Plan comparison</a>
            </p>
          </div>
          <button className="btn outline" disabled={busy} onClick={() => run()}>
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
        {testing && (
          <details className="ops-readiness" style={{ margin: "0 0 22px" }}>
            <summary>
              Razorpay ·{" "}
              {!payments.test
                ? "Test keys required"
                : !connection
                  ? "Test keys saved"
                  : connection.ok
                    ? "Test keys verified"
                    : "Connection check failed"}
            </summary>
            <p>
              One-time plan payments only. Real charges are disabled. Start a
              test in Owner workspace → Plans & billing.
            </p>
            <p>
              {payments.test
                ? "Check the server connection before starting checkout."
                : "Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to the server environment and redeploy. Use test keys only."}
            </p>
            {payments.test && (
              <>
                <button
                  type="button"
                  className="btn outline"
                  disabled={checking}
                  onClick={checkKeys}
                >
                  <RefreshCw size={15} />
                  {checking ? "Checking…" : "Verify test keys"}
                </button>
                {connection && (
                  <p
                    role={connection.ok ? "status" : "alert"}
                    style={{ color: connection.ok ? "#096a5a" : "#a52a23" }}
                  >
                    {connection.text}
                  </p>
                )}
              </>
            )}
            <p>
              {payments.webhook
                ? "Webhook secret configured. Verify delivery in Razorpay."
                : "Optional webhook secret missing. Check pending payments in Plans & billing."}
            </p>
          </details>
        )}
        <div className="ops-stats">
          {queues.map(([label, Icon, test], i) => (
            <button
              key={label}
              aria-pressed={i === queue}
              onClick={() => {
                filter(i);
                setStatus("");
                setKind("");
                search("");
              }}
            >
              <Icon size={20} />
              <b>{rows ? rows.filter(test).length : "–"}</b>
              {label}
            </button>
          ))}
        </div>
        <section className="ops-list">
          <div className="ops-filters">
            <label>
              <Search size={17} />
              <input
                type="search"
                aria-label="Search pharmacies"
                placeholder="Search name or URL"
                value={term}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <select
              aria-label="Pharmacy type"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              <option value="">All types</option>
              <option>Retail</option>
              <option>Hospital</option>
            </select>
            <select
              aria-label="Website status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All sites</option>
              <option>Live</option>
              <option>Draft</option>
              <option>Paused</option>
            </select>
          </div>
          <div className="ops-caption">
            {queues[queue][0]} · {matches.length}
            {queue === 4
              ? " · Pending, changes requested, missing licence date or due within 30 days"
              : ""}
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div role="status">{busy ? "Loading…" : message}</div>
          {!busy && rows && !matches.length && (
            <div className="ops-zero">
              <Building2 />
              <h2>
                {rows.length
                  ? "No matching pharmacies"
                  : "No pharmacies registered yet"}
              </h2>
              {rows.length ? (
                <button
                  className="btn outline"
                  onClick={() => {
                    search("");
                    filter(0);
                    setStatus("");
                    setKind("");
                  }}
                >
                  Clear filters
                </button>
              ) : (
                <>
                  <p>
                    Plan requests, website reviews and support will appear here.
                  </p>
                  <a className="btn primary" href="/">
                    Register a test pharmacy
                  </a>
                </>
              )}
            </div>
          )}
          {matches.map((r) => (
            <details className="ops-tenant" key={r.id}>
              <summary>
                <span>
                  <b>{r.name}</b>
                  <small>
                    {r.type} · /store/{r.slug}
                  </small>
                </span>
                <span>
                  {activePlan(r)}
                  <small>
                    {r.requested
                      ? "Requested " + r.requested
                      : professional(r)
                        ? "Until " + formatDate(r.planUntil!)
                        : "No pending request"}
                  </small>
                </span>
                <span>
                  {r.verification}
                  <small>{openTickets(r).length} open tickets</small>
                </span>
                <span className="ops-site" data-state={state(r)}>
                  {state(r)}
                </span>
                <ChevronDown size={18} />
              </summary>
              <fieldset disabled={busy} key={r.rev}>
                {r.requested && (
                  <section className="ops-request">
                    <h3>Plan request · {r.requested}</h3>
                    <p>
                      {r.requested === "Basic"
                        ? "Switch to Basic now. Premium features will be hidden."
                        : r.requested === activePlan(r)
                          ? "Extend this plan by 30 days."
                          : r.requested === "Professional" &&
                              activePlan(r) === "Hospital"
                            ? "Start a new 30-day Professional term. Only the first four counters will be visible. Counter search and price review will be disabled."
                            : "Begin a new 30-day " +
                              r.requested +
                              " term immediately."}
                    </p>
                    <div className="actions">
                      <button
                        className="btn primary"
                        onClick={() => {
                          const downgrade =
                            r.requested === "Basic" ||
                            (activePlan(r) === "Hospital" &&
                              r.requested === "Professional");
                          if (
                            !downgrade ||
                            confirm(
                              "Switch " +
                                r.name +
                                " to " +
                                r.requested +
                                " immediately?",
                            )
                          )
                            op(r, "approve", true);
                        }}
                      >
                        {r.requested === "Basic"
                          ? "Approve downgrade"
                          : "Approve " +
                            r.requested +
                            " for " +
                            subscriptionDays +
                            " days"}
                      </button>
                      <form
                        className="actions"
                        onSubmit={(e) => {
                          e.preventDefault();
                          op(
                            r,
                            "decline",
                            new FormData(e.currentTarget).get("reason"),
                          );
                        }}
                      >
                        <input
                          name="reason"
                          placeholder="Reason visible to owner"
                          aria-label="Reason for declining request"
                          required
                          minLength={3}
                          maxLength={200}
                        />
                        <button className="btn outline">Decline request</button>
                      </form>
                    </div>
                  </section>
                )}
                <div className="ops-pair">
                  <section>
                    <h3>Website access</h3>
                    <p>
                      {r.published
                        ? "Published " + formatDate(r.published)
                        : "Awaiting first publication"}
                    </p>
                    <div className="actions">
                      {state(r) === "Live" && (
                        <a
                          target="_blank"
                          rel="noreferrer"
                          href={"/store/" + r.slug}
                        >
                          View website <ArrowUpRight size={15} />
                        </a>
                      )}
                      {r.status === "Paused" && !r.suspended ? (
                        <span>Paused by owner</span>
                      ) : (
                        <button
                          className="btn outline"
                          onClick={() => {
                            const active = r.status === "Active";
                            if (
                              confirm(
                                (active ? "Suspend " : "Activate ") +
                                  r.name +
                                  "? " +
                                  (active
                                    ? "The public page will be unavailable."
                                    : "The latest published page will be accessible again."),
                              )
                            )
                              op(r, "moderate", active ? "Paused" : "Active");
                          }}
                        >
                          {r.status === "Active" ? "Suspend" : "Activate"}{" "}
                          website
                        </button>
                      )}
                    </div>
                  </section>
                  <section>
                    <h3>Licence review</h3>
                    <p>
                      Expiry {r.licenceExpiry || "missing"}{" "}
                      {reviewDue(r) && " · Check date"} · Document{" "}
                      {r.hasDocument ? "on file" : "missing"}
                    </p>
                    <label>
                      Internal review{" "}
                      <select
                        aria-label="Internal review"
                        value={r.verification}
                        onChange={(e) => op(r, "verify", e.target.value)}
                      >
                        <option>Pending</option>
                        <option>Reviewed</option>
                        <option>Changes requested</option>
                      </select>
                    </label>
                    <p>Private files stay with the owner.</p>
                  </section>
                </div>
                {openTickets(r).map((t) => (
                  <section key={t.id} className="ops-ticket">
                    <p>{t.text}</p>
                    <form
                      className="actions"
                      onSubmit={(e) => {
                        e.preventDefault();
                        op(r, "resolve", {
                          id: t.id,
                          reply: new FormData(e.currentTarget).get("reply"),
                        });
                      }}
                    >
                      <input
                        name="reply"
                        aria-label="Support reply"
                        placeholder="Reply to owner (optional)"
                        maxLength={500}
                      />
                      <button className="btn outline">Resolve ticket</button>
                    </form>
                  </section>
                ))}
                {!testing && (
                  <form
                    className="actions"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      op(r, "payment", {
                        ref: f.get("ref"),
                        amount: Number(f.get("amount")),
                      });
                    }}
                  >
                    <input
                      name="ref"
                      required
                      placeholder="Receipt reference"
                    />
                    <input
                      type="number"
                      min={1}
                      name="amount"
                      required
                      placeholder="Amount (INR)"
                    />
                    <button className="btn outline">
                      Record manual payment
                    </button>
                  </form>
                )}
                <details className="ops-rules">
                  <summary>Internal checklist settings</summary>
                  <p>
                    These are operating preferences. They do not establish
                    government compliance.
                  </p>
                  <form
                    className="form-grid"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      op(r, "rules", {
                        ...Object.fromEntries(f),
                        days: Number(f.get("days")),
                        photo: f.has("photo"),
                        prices: f.has("prices"),
                      });
                    }}
                  >
                    {["version", "source", "date", "days"].map((k) => (
                      <label className="field" key={k}>
                        {k}
                        <input
                          name={k}
                          defaultValue={
                            r.rules[k as "version" | "source" | "date" | "days"]
                          }
                          required
                          type={
                            k === "date"
                              ? "date"
                              : k === "days"
                                ? "number"
                                : "text"
                          }
                        />
                      </label>
                    ))}
                    <select
                      aria-label="Checklist review"
                      name="verification"
                      defaultValue={r.rules.verification}
                    >
                      <option>Pending</option>
                      <option>Reviewed</option>
                    </select>
                    <label>
                      <input
                        type="checkbox"
                        name="photo"
                        defaultChecked={r.rules.photo}
                      />{" "}
                      Require photo
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        name="prices"
                        defaultChecked={r.rules.prices}
                      />{" "}
                      Hospital price disclosures
                    </label>
                    <button className="btn primary">Update rules</button>
                  </form>
                </details>
              </fieldset>
            </details>
          ))}
        </section>
        <details className="ops-readiness">
          <summary>Recent admin activity</summary>
          {history.length === 0 ? (
            <p>No actions recorded yet.</p>
          ) : (
            history.map((e, i) => (
              <p key={i}>
                {new Date(e.created).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  dateStyle: "medium",
                  timeStyle: "short",
                })}{" "}
                IST · {eventLabels[e.event]} · {e.slug}
              </p>
            ))
          )}
        </details>
        {testing && (
          <details className="ops-readiness">
            <summary>Before inviting paying customers</summary>
            <ul>
              <li>
                Confirm pharmacy disclosure and hosting requirements with the
                relevant authority.
              </li>
              <li>
                Verify email delivery, owner invitations and role isolation with
                separate accounts.
              </li>
              <li>
                Check private uploads and restores, monitoring and scheduled
                reminders.
              </li>
              <li>
                Approve commercial hosting, final prices, receipts and payment
                processing.
              </li>
            </ul>
          </details>
        )}
      </div>
    </main>
  );
}
