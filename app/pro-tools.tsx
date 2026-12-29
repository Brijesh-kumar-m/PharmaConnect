"use client";
import { useState } from "react";
import { Crown, Plus, Trash2, Download } from "lucide-react";
import type { Profile, Store } from "../lib/pharma";
import { counterLimits, activePlan } from "../lib/designs";
import {
  priceReview,
  priceReviewCSV,
  type PriceReview,
  reportCSV,
  stockReport,
  type Report,
} from "../lib/stock-report";
import { api } from "./extras";

export function VisitorTools({
  hi,
  profile,
  change,
  enabled,
  hospitalPlan,
  upgrade,
  disabled,
}: {
  hi: boolean;
  profile: Profile;
  change: (patch: Partial<Profile>) => void;
  enabled: boolean;
  hospitalPlan: boolean;
  upgrade: () => void;
  disabled: boolean;
}) {
  const t = (en: string, h: string) => (hi ? h : en);
  const counters = profile.counters || [];
  const max = hospitalPlan
    ? counterLimits.Hospital
    : counterLimits.Professional;
  return (
    <div className="pc-visitors">
      <h3>
        <Crown size={17} />
        {t("Visitor information", "आगंतुकों की जानकारी")} ·{" "}
        {hospitalPlan ? "Hospital" : "Professional"}
      </h3>
      <p>
        {hospitalPlan
          ? t(
              "Add up to 12 service desks. Visitors can search by desk name or location. Only share public information.",
              "12 तक काउंटर जोड़ें। लोग नाम या स्थान से काउंटर खोज सकेंगे। केवल सार्वजनिक जानकारी दें।",
            )
          : t(
              "Publish a holiday notice or guide visitors to up to four service desks. Only share public information. Leave both notices empty to hide the banner.",
              "छुट्टी की सूचना या चार काउंटर तक का पता और समय दिखाएँ। केवल सार्वजनिक जानकारी दें। बैनर छिपाने के लिए दोनों सूचनाएँ खाली रखें।",
            )}
      </p>
      {enabled ? (
        <fieldset disabled={disabled}>
          <div className="form-grid">
            {(["notice", "noticeHi"] as const).map((key) => (
              <label className="field" key={key}>
                {key === "notice"
                  ? t("Notice in English", "अंग्रेज़ी में सूचना")
                  : t("Notice in Hindi", "हिंदी में सूचना")}
                <input
                  maxLength={180}
                  value={profile[key] ?? ""}
                  onChange={(e) => change({ [key]: e.target.value })}
                />
              </label>
            ))}
          </div>
          {counters.map((counter, i) => (
            <div key={i} className="pc-counter-input">
              {(["name", "location", "hours"] as const).map((key, j) => (
                <label className="field" key={key}>
                  {
                    [
                      t("Service or counter", "सेवा या काउंटर"),
                      t("Location", "पता"),
                      t("Hours", "समय"),
                    ][j]
                  }
                  <input
                    required
                    value={counter[key]}
                    maxLength={[50, 120, 70][j]}
                    onChange={(e) =>
                      change({
                        counters: counters.map((c, n) =>
                          n === i ? { ...c, [key]: e.target.value } : c,
                        ),
                      })
                    }
                  />
                </label>
              ))}
              <button
                type="button"
                className="btn outline"
                aria-label={t("Remove counter ", "काउंटर हटाएँ ") + (i + 1)}
                onClick={() =>
                  change({ counters: counters.filter((_, n) => n !== i) })
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          {counters.length < max && (
            <button
              type="button"
              className="btn outline"
              onClick={() =>
                change({
                  counters: [
                    ...counters,
                    { name: "", location: "", hours: "" },
                  ],
                })
              }
            >
              <Plus size={16} />
              {t("Add service or counter", "सेवा या काउंटर जोड़ें")}
            </button>
          )}
          {counters.some((c) => Object.values(c).some((v) => !v.trim())) && (
            <p role="alert">
              {t(
                "Complete each counter or remove it before saving.",
                "सेव करने से पहले काउंटर का विवरण पूरा करें या हटाएँ।",
              )}
            </p>
          )}
        </fieldset>
      ) : (
        <button
          type="button"
          className="btn outline"
          disabled={disabled}
          onClick={upgrade}
        >
          {t("Compare plans", "प्लान देखें")}
        </button>
      )}
    </div>
  );
}

export function ReviewReport({
  s,
  local,
  hi,
  download,
}: {
  s: Store;
  local: boolean;
  hi: boolean;
  download: (name: string, body: string, type: string) => void;
}) {
  const [report, set] = useState<Report>(),
    [threshold, pick] = useState("10"),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const t = (en: string, h: string) => (hi ? h : en);
  return (
    <details className="panel pc-report">
      <summary>
        <Crown size={17} />{" "}
        {t("Reorder & expiry report", "कम स्टॉक और एक्सपायरी रिपोर्ट")} ·
        {activePlan(s)}
      </summary>
      <p>
        {t(
          "Review combined stock across batches. Expired units are excluded from the total. The expiry list includes expired batches and the current and next two calendar months.",
          "सभी बैच का स्टॉक साथ देखें। कुल में एक्सपायर यूनिट नहीं गिनी जातीं। सूची में एक्सपायर बैच और इस महीने से अगले दो महीने तक के बैच हैं।",
        )}
      </p>
      <form
        className="actions"
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          fail("");
          set(undefined);
          try {
            const result = local
              ? stockReport(s.inventory, Number(threshold))
              : (await api("replenishment/" + s.id + "/" + threshold))?.result;
            if (!result)
              throw Error(t("Please sign in again.", "फिर से लॉग इन करें।"));
            set(result);
          } catch (e) {
            fail(e instanceof Error ? e.message : "Try again");
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          {t("Flag units at or below", "इस मात्रा या कम पर दिखाएँ")}{" "}
          <input
            aria-label="Low stock threshold"
            type="number"
            value={threshold}
            min={1}
            max={10000}
            required
            disabled={busy}
            onChange={(e) => {
              pick(e.target.value);
              set(undefined);
            }}
          />
        </label>
        <button className="btn primary" disabled={busy}>
          {t("Run report", "रिपोर्ट देखें")}
        </button>
        {report && (
          <button
            className="btn outline"
            type="button"
            onClick={() =>
              download(
                "stock-review.csv",
                "\uFEFF" + reportCSV(report),
                "text/csv;charset=utf-8",
              )
            }
          >
            <Download size={16} />
            {t("Download report", "रिपोर्ट डाउनलोड करें")}
          </button>
        )}
      </form>
      {error && <p role="alert">{error}</p>}
      {report && (
        <div className="pc-report-list">
          <h3>
            {t("Low or out of stock", "कम या शून्य स्टॉक")} ·{" "}
            {report.low.length}
          </h3>
          {report.low.map((m, i) => (
            <p key={i}>
              {m.medicine}{" "}
              <b>
                {" "}
                · {m.available} {t("available", "उपलब्ध")}
              </b>
            </p>
          ))}
          <h3>
            {t("Batch review through", "बैच समीक्षा की अंतिम अवधि")}{" "}
            {report.through} · {report.batches.length}
          </h3>
          {report.batches.map((m, i) => (
            <p key={i}>
              {m.medicine} · {m.batch || "—"} · {m.quantity}{" "}
              {t("units", "यूनिट")}{" "}
              <b>
                {" "}
                · {m.expiry} {m.expired ? t("Expired", "एक्सपायर") : ""}
              </b>
            </p>
          ))}
          {!report.low.length && !report.batches.length && (
            <p>
              {t(
                "No matching stock to review.",
                "कोई स्टॉक इस सीमा में नहीं है।",
              )}
            </p>
          )}
        </div>
      )}
    </details>
  );
}

export function PriceReport({
  s,
  hi,
  local,
  download,
}: Parameters<typeof ReviewReport>[0]) {
  const [report, set] = useState<PriceReview>(),
    [error, fail] = useState(""),
    [loading, wait] = useState(false);
  const t = (en: string, h: string) => (hi ? h : en);
  return (
    <details className="panel pc-report">
      <summary>
        <Crown size={17} />
        {t("Hospital price review", "अस्पताल मूल्य समीक्षा")}
      </summary>
      <p>
        {t(
          "Find batches with missing brand, generic, manufacturer, PTR or PTC before publishing. Only the pharmacy owner can view this report.",
          "प्रकाशन से पहले अधूरे ब्रांड, जेनेरिक नाम, निर्माता, PTR या PTC वाले बैच खोजें। केवल मालिक यह रिपोर्ट देख सकता है।",
        )}
      </p>
      <div className="actions">
        <button
          className="btn primary"
          disabled={loading}
          type="button"
          onClick={async () => {
            fail("");
            wait(true);
            set(undefined);
            try {
              const r = local
                ? priceReview(s.inventory)
                : (await api("price-review/" + s.id))?.result;
              if (!r) throw Error(t("Sign in again.", "फिर से लॉग इन करें।"));
              set(r);
            } catch (e) {
              fail(e instanceof Error ? e.message : "Try again");
            } finally {
              wait(false);
            }
          }}
        >
          {t("Check price fields", "मूल्य फ़ील्ड जाँचें")}
        </button>
        {report && (
          <button
            type="button"
            className="btn outline"
            onClick={() =>
              download(
                "hospital-price-review.csv",
                "\uFEFF" + priceReviewCSV(report),
                "text/csv;charset=utf-8",
              )
            }
          >
            <Download size={16} />
            {t("Download price review", "मूल्य रिपोर्ट डाउनलोड करें")}
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {report && (
        <div className="pc-report-list">
          <h3 role="status">
            {report.total
              ? report.rows.length +
                " / " +
                report.total +
                t(" batches need review", " बैच की जाँच बाकी है")
              : t(
                  "Add inventory to check prices.",
                  "मूल्य जाँच के लिए स्टॉक जोड़ें।",
                )}
          </h3>
          {report.rows.map((m, i) => (
            <p key={i}>
              {m.name} · {m.batch || "—"} <b> · {m.missing.join(", ")}</b>
            </p>
          ))}
        </div>
      )}
    </details>
  );
}
