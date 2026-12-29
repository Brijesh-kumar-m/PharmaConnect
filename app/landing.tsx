"use client";
import { useState } from "react";
import {
  Plus,
  Languages,
  MonitorSmartphone,
  FileSpreadsheet,
  QrCode,
  ClipboardCheck,
  Store,
} from "lucide-react";
import { signIn } from "../lib/config";
import Shopfront from "./shopfront";
const plans = [
  ["Pilot", "₹0", "Explore the workspace", "डेमो आज़माएँ"],
  ["Basic", "₹199", "Website, QR and stock list", "वेबसाइट, QR और स्टॉक"],
  ["Professional", "₹399", "Staff roles and support", "टीम और सहायता"],
  ["Hospital", "₹999", "Hospital price disclosures", "अस्पताल की मूल्य सूची"],
];
export function Landing({
  local,
  demoOnly,
}: {
  local: () => void;
  demoOnly: boolean;
}) {
  const [hi, set] = useState(false);
  const t = (en: string, h: string) => (hi ? h : en);
  return (
    <main className="shop landing" lang={hi ? "hi" : "en"}>
      <header className="wrap shop-nav">
        <div className="shop-logo">
          <span>
            <Plus strokeWidth={5} />
          </span>
          PharmaConnect
        </div>
        <nav>
          <a href="#features">{t("How it works", "कैसे काम करता है")}</a>
          <a href="#pricing">{t("Pricing", "प्लान")}</a>
        </nav>
        <button className="locale" onClick={() => set(!hi)}>
          <Languages size={18} />
          {hi ? "English" : "हिंदी"}
        </button>
        {demoOnly ? (
          <button className="shop-cta" onClick={local}>
            {t("Open demo", "डेमो खोलें")}
          </button>
        ) : (
          <a className="shop-cta" href={signIn}>
            {t("Sign in", "लॉग इन")}
          </a>
        )}
      </header>
      <div className="shop-hero">
        <div className="wrap shop-flex">
          <section>
            <div className="eyeline">
              <Store size={17} />
              {t("Retail & hospital pharmacies", "मेडिकल स्टोर और अस्पताल")}
            </div>
            <h1>{t("Your pharmacy, online.", "आपकी फ़ार्मेसी, अब ऑनलाइन।")}</h1>
            <p>
              {t(
                "Give customers one place to check medicine availability, store hours and directions before they visit.",
                "ग्राहक आने से पहले दवा का स्टॉक, दुकान का समय और रास्ता एक ही जगह देख सकें।",
              )}
            </p>
            <div className="shop-actions">
              <a href="/store/sample-pharmacy" className="shop-cta">
                <Store size={18} />
                {t("View sample store", "डेमो स्टोर देखें")}
              </a>
              {demoOnly ? (
                <button className="shop-cta alt" onClick={local}>
                  <MonitorSmartphone size={18} />
                  {t("Try dashboard", "डैशबोर्ड देखें")}
                </button>
              ) : (
                <a className="shop-cta alt" href={signIn}>
                  {t("Register pharmacy", "फ़ार्मेसी पंजीकरण")}
                </a>
              )}
            </div>
          </section>
          <Shopfront name="Sharma Medical Store" />
        </div>
      </div>
      <section className="wrap pc-intro" id="features">
        <h2>
          {t("From stock list to shop counter", "स्टॉक लिस्ट से दुकान के काउंटर तक")}
        </h2>
        <div className="pc-cols">
          {(
            [
              [
                FileSpreadsheet,
                t("Add medicines", "दवाइयाँ जोड़ें"),
                t(
                  "Type an entry or map columns from an Excel or CSV file. Check errors before saving.",
                  "दवाइयाँ भरें या Excel और CSV से सूची अपलोड करें। सेव करने से पहले गलतियाँ जाँचें।",
                ),
              ],
              [
                ClipboardCheck,
                t("Review and publish", "जाँचकर प्रकाशित करें"),
                t(
                  "Preview the store page and confirm your stock. Your edits stay in draft until you publish.",
                  "स्टोर का पेज देखें और स्टॉक की पुष्टि करें। प्रकाशित होने तक बदलाव ड्राफ्ट में रहते हैं।",
                ),
              ],
              [
                QrCode,
                t("Share your QR code", "QR कोड साझा करें"),
                t(
                  "Print a counter sign. Customers can scan it and search your published list without an account.",
                  "काउंटर के लिए पोस्टर प्रिंट करें। ग्राहक बिना लॉग इन किए दवा खोज सकते हैं।",
                ),
              ],
            ] as const
          ).map(([Icon, title, note]) => (
            <article key={title}>
              <span>
                <Icon size={23} />
              </span>
              <h3>{title}</h3>
              <p>{note}</p>
            </article>
          ))}
        </div>
        <div className="pc-demo">
          <div>
            <h3>{t("Explore with sample data", "उदाहरण डेटा से सीखें")}</h3>
            <p>
              {t(
                "Demo edits stay in this browser. Use fictional details only. No real accounts, payments or messages.",
                "बदलाव इसी ब्राउज़र में रहते हैं। केवल काल्पनिक जानकारी डालें। असली अकाउंट, भुगतान और संदेश बंद हैं।",
              )}
            </p>
          </div>
          <button className="shop-cta" onClick={local}>
            <MonitorSmartphone size={18} />
            {t("Try demo dashboard", "डेमो डैशबोर्ड")}
          </button>
        </div>
      </section>
      <section id="pricing" className="wrap pc-plans">
        <h2>{t("Proposed monthly plans", "प्रस्तावित मासिक प्लान")}</h2>
        <p>
          {t(
            "Pilot pricing for feedback. No payment is taken here.",
            "डेमो के लिए अनुमानित दरें। यहाँ भुगतान नहीं लिया जाता।",
          )}
        </p>
        <div>
          {plans.map(([name, price, en, h]) => (
            <article key={name}>
              <b>{name}</b>
              <span>{t(en, h)}</span>
              <strong>{price}</strong>
            </article>
          ))}
        </div>
      </section>
      <footer className="wrap">
        <b>PharmaConnect</b>
        <p>
          {t(
            "Information service only. No medicine orders or government certification.",
            "सिर्फ जानकारी के लिए। दवाइयों के ऑर्डर या सरकारी प्रमाणन की सेवा नहीं है।",
          )}
        </p>
      </footer>
    </main>
  );
}
