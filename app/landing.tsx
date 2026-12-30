"use client";
import { useState } from "react";
import {
  ArrowRight,
  Building2,
  Languages,
  Plus,
  QrCode,
  Store,
  Table2,
  PanelsTopLeft,
} from "lucide-react";
import PlanComparison from "./plan-comparison";
import { signIn } from "../lib/config";
import DesignPicker, { example, Miniature } from "./design-picker";
import type { Plan, Kind } from "../lib/designs";

export function Landing({
  local,
  demoOnly,
  library = false,
  pricing = false,
}: {
  local?: () => void;
  demoOnly: boolean;
  library?: boolean;
  pricing?: boolean;
}) {
  const [hi, set] = useState(false);
  const [view, show] = useState<{ plan?: Plan; revision: number }>({
    revision: 0,
  });
  const explore = (plan: Plan) => {
    if (plan === "Hospital") setKind("Hospital");
    show((v) => ({ plan, revision: v.revision + 1 }));
    requestAnimationFrame(() =>
      document.getElementById("templates")?.scrollIntoView({ block: "start" }),
    );
  };
  const [kind, setKind] = useState<Kind>("Retail");
  const t = (en: string, h: string) => (hi ? h : en);
  const page = example(kind);
  const picker = (
    <div className="pc-kinds">
      <button
        type="button"
        aria-pressed={kind === "Retail"}
        onClick={() => {
          setKind("Retail");
          show({ revision: 0 });
        }}
      >
        <Store size={16} />
        {t("Medical store", "मेडिकल स्टोर")}
      </button>
      <button
        type="button"
        aria-pressed={kind === "Hospital"}
        onClick={() => {
          setKind("Hospital");
          show({ revision: 0 });
        }}
      >
        <Building2 size={16} />
        {t("Hospital", "अस्पताल")}
      </button>
    </div>
  );
  const gallery = (
    <section className="wrap pc-gallery" id="templates">
      <div className="pc-gallery-header">
        <div>
          <span className="pc-kicker">
            {t("Website collection", "वेबसाइट संग्रह")}
          </span>
          <h2>{t("Choose your template", "अपना टेम्पलेट चुनें")}</h2>
        </div>
        {picker}
      </div>
      {view.plan === "Hospital" && (
        <p className="pc-collection-hint">
          {t(
            "Hospital plan preview · Open any design and search for a counter or floor.",
            "Hospital प्लान प्रीव्यू · कोई भी डिज़ाइन खोलकर काउंटर या मंज़िल खोजें।",
          )}
        </p>
      )}
      <DesignPicker
        key={kind + view.revision}
        initialTier={view.plan === "Basic" ? "Basic" : "All"}
        hospitalPreview={view.plan === "Hospital"}
        page={page}
        hi={hi}
      />
      <p className="pc-gallery-note">
        {t(
          "Previews use illustrative content. Your website shows only the information you publish.",
          "प्रीव्यू में उदाहरण हैं। वेबसाइट पर केवल आपकी प्रकाशित जानकारी दिखेगी।",
        )}
      </p>
    </section>
  );
  return (
    <main className="shop landing" lang={hi ? "hi" : "en"}>
      <header className="wrap shop-nav">
        <a className="shop-logo" href="/">
          <span>
            <Plus strokeWidth={5} />
          </span>
          PharmaConnect
        </a>
        <nav>
          <a href="#templates">{t("Templates", "टेम्पलेट")}</a>
          <a href="/#features">{t("How it works", "कैसे काम करता है")}</a>
          <a href="/pricing">{t("Plans", "प्लान")}</a>
        </nav>
        <button type="button" className="locale" onClick={() => set(!hi)}>
          <Languages size={17} />
          {hi ? "English" : "हिंदी"}
        </button>
        {demoOnly && local ? (
          <button className="shop-cta" onClick={local}>
            {t("Open demo", "डेमो खोलें")}
          </button>
        ) : (
          <a className="shop-cta" href={demoOnly ? "/demo" : signIn}>
            {demoOnly ? t("Open demo", "डेमो खोलें") : t("Sign in", "लॉग इन")}{" "}
            <ArrowRight size={16} />
          </a>
        )}
      </header>
      {!library && (
        <div className="pc-cover">
          <div className="wrap pc-lead">
            <section>
              <span className="pc-kicker">
                <span />
                {t("Retail & hospital pharmacies", "मेडिकल स्टोर और अस्पताल")}
              </span>
              <h1>
                {hi ? (
                  "आपकी फ़ार्मेसी, अब ऑनलाइन।"
                ) : (
                  <>
                    Your pharmacy,
                    <br />
                    <em>online.</em>
                  </>
                )}
              </h1>
              <p>
                {t(
                  "Share your medicine list, hours and directions on one website. Update stock from your dashboard and keep the same QR code.",
                  "एक ही वेबसाइट पर दवाओं की सूची, समय और पता दें। डैशबोर्ड से स्टॉक अपडेट करें और वही QR कोड रखें।",
                )}
              </p>
              <div className="shop-actions">
                {demoOnly ? (
                  <>
                    <a href="/store/sample-pharmacy" className="shop-cta">
                      {t("View sample store", "डेमो स्टोर देखें")}
                    </a>
                    <button className="shop-cta alt" onClick={local}>
                      {t("Try dashboard", "डैशबोर्ड देखें")}
                    </button>
                  </>
                ) : (
                  <>
                    <a className="shop-cta" href="/signup">
                      {t("Create account", "अकाउंट बनाएँ")}{" "}
                      <ArrowRight size={17} />
                    </a>
                    <a className="shop-cta alt" href="#templates">
                      {t("Browse templates", "टेम्पलेट देखें")}
                    </a>
                  </>
                )}
              </div>
              <small className="pc-mode">
                {demoOnly
                  ? t(
                      "Use fictional details only. Edits stay in this browser.",
                      "केवल काल्पनिक जानकारी डालें। बदलाव इसी ब्राउज़र में रहते हैं।",
                    )
                  : t(
                      "Free testing · Use sample details only",
                      "मुफ़्त परीक्षण · केवल उदाहरण के लिए जानकारी डालें",
                    )}
              </small>
            </section>
            <div className="pc-showcase">
              <div className="pc-browser">
                <div className="pc-dots">
                  <i />
                  <i />
                  <i />
                  <span>
                    {kind === "Retail" ? "Grove" : "Atrium"} ·{" "}
                    {t("Website preview", "वेबसाइट प्रीव्यू")}
                  </span>
                </div>
                <Miniature page={page} design={page.profile.design} hi={hi} />
              </div>
              {picker}
            </div>
          </div>
        </div>
      )}
      {!pricing && gallery}
      {!library && (
        <>
          <section className="pc-benefits" id="features">
            <div className="wrap pc-intro">
              <span className="pc-kicker">
                {t("From draft to counter", "ड्राफ्ट से काउंटर तक")}
              </span>
              <h2>{t("One link for every visit", "हर बार वही लिंक")}</h2>
              <div className="pc-cols">
                {(
                  [
                    [
                      Table2,
                      t("Add your stock", "स्टॉक जोड़ें"),
                      t(
                        "Enter items individually or import a spreadsheet. Review quantities and expiry dates.",
                        "दवाइयाँ भरें या शीट अपलोड करें। मात्रा और एक्सपायरी जाँचें।",
                      ),
                    ],
                    [
                      PanelsTopLeft,
                      t("Preview and publish", "देखें और प्रकाशित करें"),
                      t(
                        "Pick a template and confirm what customers can see in English and Hindi.",
                        "टेम्पलेट चुनें और ग्राहक को दिखने वाली जानकारी की पुष्टि करें।",
                      ),
                    ],
                    [
                      QrCode,
                      t("Display a QR code", "QR कोड लगाएँ"),
                      t(
                        "Print your counter sign once. Your link stays the same as you publish changes.",
                        "काउंटर पर QR एक बार लगाएँ। स्टॉक बदलने पर भी लिंक वही रहेगा।",
                      ),
                    ],
                  ] as const
                ).map(([Icon, title, text]) => (
                  <article key={title}>
                    <span>
                      <Icon />
                    </span>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
      <div className="wrap pc-price-wrap">
        <PlanComparison hi={hi} explore={explore} />
      </div>
      {pricing && gallery}
      <footer className="wrap">
        <b>PharmaConnect</b>
        <p>
          {t(
            "Information only. No online ordering or government certification.",
            "सिर्फ़ जानकारी के लिए। ऑनलाइन ऑर्डर या सरकारी प्रमाणन की सेवा नहीं है।",
          )}
        </p>
      </footer>
    </main>
  );
}
