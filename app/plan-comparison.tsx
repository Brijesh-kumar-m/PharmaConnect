"use client";
import {
  ArrowRight,
  Check,
  Minus,
  ShieldCheck,
  CalendarDays,
} from "lucide-react";
import {
  activePlan,
  plans,
  rates,
  counterLimits,
  subscriptionDays,
  type Plan,
} from "../lib/designs";
import { formatDate, type Store } from "../lib/pharma";

/** Small storefront elevations for the three plan cards. */
function Building({ plan }: { plan: Plan }) {
  const hospital = plan === "Hospital",
    pro = plan === "Professional";
  const windows = (x: number, y: number, count: number, rows: number) =>
    Array.from({ length: count * rows }, (_, i) => (
      <rect
        key={i}
        x={x + (i % count) * 13}
        y={y + Math.floor(i / count) * 14}
        width="8"
        height="9"
        rx="1"
        fill="var(--glass)"
      />
    ));
  return (
    <svg
      className="pc-building"
      aria-hidden="true"
      viewBox="0 0 188 116"
      fill="none"
    >
      <circle cx="106" cy="72" r="62" fill="var(--sky)" />
      <path
        d="M8 107h175M4 56h32m111-22h29"
        stroke="var(--frame)"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity=".5"
      />
      <g fill="var(--leafy)">
        <ellipse cx="22" cy="91" rx="10" ry="16" />
        <ellipse cx="169" cy="85" rx="10" ry="22" />
      </g>
      <g
        stroke="var(--frame)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d="M22 107V91m147 16V83" />
        {hospital ? (
          <>
            <path d="M31 107V53h129v54Z" fill="var(--outer)" />
            {windows(38, 61, 2, 3)}
            {windows(131, 61, 2, 3)}
            <path d="M65 107V18h60v89" fill="var(--face)" />
            <path
              d="M92 25h7v7h7v7h-7v7h-7v-7h-7v-7h7Z"
              stroke="none"
              fill="var(--frame)"
            />
            {windows(73, 54, 4, 2)}
            <path d="M82 107V88h26v19m-13 0V88" fill="var(--glass)" />
            <path d="M76 84h38" strokeWidth="5" />
          </>
        ) : (
          <>
            {pro && (
              <>
                <path d="M92 107V18h58v89" fill="var(--outer)" />
                {windows(101, 25, 3, 5)}
              </>
            )}
            <path
              d={pro ? "M30 107V36h93v71" : "M43 107V37h108v70"}
              fill="var(--face)"
            />
            <g
              transform={
                pro ? "translate(30,36) scale(.86,1)" : "translate(43,37)"
              }
            >
              <path d="M0 20h108l6 13H-6Z" fill="var(--outer)" />
              {Array.from({ length: 10 }, (_, i) => (
                <path
                  key={i}
                  d={"M" + (-6 + 12 * i) + " 33h12v2a6 6 0 0 1-12 0Z"}
                  strokeWidth="1.2"
                  fill={i % 2 ? "var(--face)" : "var(--frame)"}
                />
              ))}
              <path
                d="M43 70V46h22v24M54 46v24M9 46h25v16H9zm65 0h25v16H74Z"
                fill="var(--glass)"
              />
              <path d="M17 10h21m32 0h21M54 5v10m-5-5h10" strokeWidth="3" />
            </g>
          </>
        )}
        <path d="M14 107h164" strokeWidth="3" />
      </g>
    </svg>
  );
}
type Props = {
  hi?: boolean;
  workspace?: Store;
  busy?: boolean;
  request?: (plan: Plan) => void;
  explore?: (plan: Plan) => void;
};
export default function PlanComparison({
  hi = false,
  workspace,
  busy,
  request,
  explore,
}: Props) {
  const t = (en: string, h: string) => (hi ? h : en);
  const current = workspace && activePlan(workspace);
  const descriptions = {
    Basic: [
      t("For a single pharmacy", "एक फ़ार्मेसी के लिए"),
      t("4 website designs", "4 वेबसाइट डिज़ाइन"),
      t(
        "Medicine search in Hindi & English",
        "हिंदी और अंग्रेज़ी में दवा खोजें",
      ),
      t("QR code, directions and contact", "QR कोड, रास्ता और संपर्क"),
      t("Excel import and CSV export", "Excel इम्पोर्ट और CSV एक्सपोर्ट"),
    ],
    Professional: [
      t("For busy pharmacy teams", "व्यस्त फ़ार्मेसी टीम के लिए"),
      t("Everything in Basic, plus", "Basic की सभी सुविधाओं के साथ"),
      t("All 10 designs for your pharmacy", "अपनी फ़ार्मेसी के सभी 10 डिज़ाइन"),
      t("Bilingual notices and 4 counters", "दो भाषाओं में सूचना और 4 काउंटर"),
      t("Reorder and expiry reports", "कम स्टॉक और एक्सपायरी रिपोर्ट"),
    ],
    Hospital: [
      t("For hospital pharmacies", "अस्पताल की फ़ार्मेसी के लिए"),
      t(
        "Everything in Professional, plus",
        "Professional की सभी सुविधाओं के साथ",
      ),
      t("Up to 12 pharmacy counters", "अधिकतम 12 फ़ार्मेसी काउंटर"),
      t("Search by counter name or floor", "नाम या मंज़िल से काउंटर खोजें"),
      t(
        "PTR / PTC review and CSV export",
        "PTR / PTC समीक्षा और CSV एक्सपोर्ट",
      ),
    ],
  };
  const features = [
    [
      t("Website designs per pharmacy", "प्रति फ़ार्मेसी डिज़ाइन"),
      "4",
      "10",
      "10",
    ],
    [
      t("Hindi & English, contact and QR", "हिंदी और अंग्रेज़ी, संपर्क और QR"),
      true,
      true,
      true,
    ],
    [
      t("Stock search and publication history", "स्टॉक खोज और प्रकाशन रिकॉर्ड"),
      true,
      true,
      true,
    ],
    [
      t("Excel import and CSV export", "Excel इम्पोर्ट और CSV एक्सपोर्ट"),
      true,
      true,
      true,
    ],
    [t("Bilingual visitor notices", "दो भाषाओं में सूचना"), false, true, true],
    [
      t("Counters with individual hours", "अलग समय वाले काउंटर"),
      false,
      String(counterLimits.Professional),
      String(counterLimits.Hospital),
    ],
    [
      t("Low-stock limits and expiry reports", "कम स्टॉक और एक्सपायरी रिपोर्ट"),
      false,
      true,
      true,
    ],
    [
      t("Searchable hospital directory", "अस्पताल में काउंटर की खोज"),
      false,
      false,
      true,
    ],
    [
      t(
        "Missing price fields report and CSV",
        "अधूरी कीमतों की रिपोर्ट और CSV",
      ),
      false,
      false,
      true,
    ],
  ] as const;
  return (
    <section
      id="plans"
      lang={hi ? "hi" : "en"}
      className="pc-pricing"
      data-workspace={Boolean(workspace)}
    >
      {!workspace && (
        <div className="pc-price-title">
          <span>{t("Proposed pricing", "प्रस्तावित कीमतें")}</span>
          <h2>
            {t("Choose your pharmacy plan", "अपनी फ़ार्मेसी का प्लान चुनें")}
          </h2>
          <p>
            {t(
              "Start with a searchable website, manage stock or guide visitors across a hospital.",
              "अपनी वेबसाइट बनाएँ, स्टॉक संभालें या अस्पताल में सही काउंटर खोजने में मदद करें।",
            )}
          </p>
        </div>
      )}
      <div className="pc-price-meta">
        <span>
          <ShieldCheck size={17} />
          {t("₹0 during personal testing", "निजी परीक्षण में ₹0")}
        </span>
        <span>
          <CalendarDays size={16} />
          {t(
            "Proposed rates per pharmacy · No automatic renewal",
            "प्रति फ़ार्मेसी प्रस्तावित कीमत · ऑटो रिन्यूअल नहीं",
          )}
        </span>
      </div>
      <div className="pc-offers">
        {plans.map((plan) => {
          const [audience, ...included] = descriptions[plan],
            selected = current === plan,
            blocked =
              plan === "Hospital" &&
              workspace &&
              workspace.profile.type !== "Hospital";
          const text = blocked
            ? t("Hospital pharmacies only", "केवल अस्पताल के लिए")
            : workspace?.requested === plan
              ? t("Requested", "अनुरोध भेजा गया")
              : selected
                ? plan === "Basic"
                  ? t("Current plan", "वर्तमान प्लान")
                  : t("Request renewal", "रिन्यूअल का अनुरोध")
                : t("Request " + plan, plan + " का अनुरोध");
          return (
            <article
              key={plan}
              className="pc-offer"
              data-package={plan}
              data-current={selected}
            >
              <div className="pc-offer-top">
                <Building plan={plan} />
                <h3>{plan}</h3>
                <div className="pc-rate">
                  <b>₹{rates[plan]}</b>
                  <span>
                    {t("/ " + subscriptionDays + " days", "/ 30 दिन")}
                  </span>
                </div>
              </div>
              <div className="pc-offer-body">
                <strong>{audience}</strong>
                <ul>
                  {included.map((feature) => (
                    <li key={feature}>
                      <Check size={16} strokeWidth={2.5} />
                      {feature}
                    </li>
                  ))}
                </ul>
                {selected && plan !== "Basic" && workspace?.planUntil && (
                  <p>
                    {t("Active until ", "समाप्ति ")}
                    {formatDate(workspace.planUntil)}
                  </p>
                )}
                {workspace ? (
                  <button
                    type="button"
                    disabled={
                      !!blocked ||
                      busy ||
                      !request ||
                      !!workspace.requested ||
                      (selected && plan === "Basic")
                    }
                    onClick={() => request?.(plan)}
                  >
                    {text}
                  </button>
                ) : (
                  <button type="button" onClick={() => explore?.(plan)}>
                    {t("Explore " + plan, plan + " देखें")}
                    <ArrowRight size={17} />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <div className="pc-matrix">
        <h3>{t("Compare plans", "प्लान की तुलना करें")}</h3>
        <table aria-label={t("Plan comparison", "प्लान की तुलना")}>
          <thead>
            <tr>
              <th scope="col">{t("Features", "सुविधाएँ")}</th>
              {plans.map((plan) => (
                <th scope="col" key={plan}>
                  {plan}
                  <span>₹{rates[plan]}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {features.map(([label, ...values]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {values.map((v, i) => (
                  <td key={i}>
                    {typeof v === "string" ? (
                      v
                    ) : v ? (
                      <Check aria-label={t("Included", "उपलब्ध")} size={18} />
                    ) : (
                      <Minus
                        aria-label={t("Unavailable", "शामिल नहीं")}
                        size={16}
                      />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          {t(
            "All plans keep the same published URL and QR code. Hospital pharmacies can display PTR and PTC on every plan. The Hospital plan adds a private report for incomplete entries.",
            "हर प्लान में प्रकाशित लिंक और QR कोड एक ही रहते हैं। सभी प्लान में अस्पताल PTR और PTC दिखा सकते हैं। Hospital प्लान अधूरी एंट्री की निजी रिपोर्ट भी देता है।",
          )}
        </p>
      </div>
    </section>
  );
}
