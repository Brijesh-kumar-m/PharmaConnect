"use client";
import { useId, useState, useEffect } from "react";
import {
  MapPin,
  Clock3,
  Phone,
  MessageCircle,
  Languages,
  Search,
  Pill,
  Package,
  ShoppingBag,
  FlaskConical,
  Tablets,
  FileBadge2,
  RefreshCw,
  Check,
  X,
  MapPinned,
  UserRound,
  Plus,
  Minus,
  ListFilter,
  HeartPulse,
  Megaphone,
  ArrowRight,
  Sun,
  Moon,
  CalendarDays,
  BookOpenText,
} from "lucide-react";
import {
  type PublicPage,
  findStock,
  currency,
  formatDate,
  reviewDays,
} from "../lib/pharma";
import { GardenArt, HospitalArt } from "./design-art";
import { Hospital, ArrowUpRight, ArrowDown, Activity } from "lucide-react";
import { chatUrl, whatsappDigits } from "../lib/whatsapp";
import { ContactQR } from "./contact-qr";
import Shopfront from "./shopfront";
export default function StoreView({
  snapshot,
  slug,
  embedded = false,
  hindi = false,
  websiteUrl,
}: {
  snapshot: PublicPage;
  slug: string;
  embedded?: boolean;
  hindi?: boolean;
  websiteUrl?: string;
}) {
  const [hi, lang] = useState(hindi),
    [desk, findDesk] = useState(""),
    [term, search] = useState(""),
    [only, filter] = useState(false),
    [form, select] = useState(""),
    [limit, more] = useState(12);
  const t = (en: string, h: string) => (hi ? h : en);
  const { profile: p, items, date, period } = snapshot,
    list = findStock(items, term, only, form),
    demo = ["sharma-medical-demo", "o2-hospital-demo"].includes(slug);
  const design = p.design,
    hospital = p.type === "Hospital";
  const alphabetic = design === "index" || design === "ledger";
  if (alphabetic)
    list.sort((a, b) => a.name.localeCompare(b.name, hi ? "hi" : "en"));
  const banner = hi ? p.noticeHi || p.notice : p.notice || p.noticeHi;
  const counters = p.counters || [];
  const searchable = p.counterSearch && counters.length > 0;
  const visible = searchable
    ? counters.filter((c) =>
        (c.name + " " + c.location)
          .toLowerCase()
          .includes(desk.trim().toLowerCase()),
      )
    : counters;
  const deskSearch = searchable ? (
    <label className="pc-desk-search">
      <Search size={16} />
      <input
        type="search"
        value={desk}
        onChange={(e) => findDesk(e.target.value)}
        aria-label={t("Search counters", "काउंटर खोजें")}
        placeholder={t("Counter name or floor", "नाम या मंज़िल")}
      />
      <span aria-live="polite">
        {visible.length}/{counters.length}
      </span>
    </label>
  ) : null;
  const emptyDesks =
    searchable && !visible.length ? (
      <p className="pc-no-desk">
        {t(
          "No matching counters. Try a different floor.",
          "कोई काउंटर नहीं मिला। दूसरी मंज़िल खोजें।",
        )}
      </p>
    ) : null;
  const count = items.filter((m) => m.available).length;
  const prefix = useId();
  const stockId = embedded ? prefix + "-stock" : "stock";
  const detailsId = embedded ? prefix + "-details" : "details";
  const inlineSearch = [
    "quick",
    "orbit",
    "pulse",
    "corner",
    "lobby",
    "shelf",
    "beacon",
    "ledger",
  ].includes(design);
  const detailTitle = hospital
    ? t("Pharmacy desk", "फ़ार्मेसी काउंटर")
    : t("Store details", "स्टोर की जानकारी");
  const address = p.address || p.city;
  const forms = [...new Set(items.map((m) => m.form).filter(Boolean))].sort();
  const directions =
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(address);
  const phone = "tel:" + p.phone.replace(/[^+0-9]/g, "");
  const whatsapp = whatsappDigits(p.whatsapp);
  const [localUrl, setLocalUrl] = useState("");
  useEffect(() => {
    if (!embedded && !websiteUrl)
      setLocalUrl(location.origin + location.pathname);
  }, [embedded, websiteUrl, slug]);
  const publicUrl = websiteUrl || localUrl;
  function enquiry(item?: PublicPage["items"][number]) {
    if (!whatsapp) return null;
    const match =
      item ?? (term.trim() && list.length === 1 ? list[0] : undefined);
    const product = match
      ? [match.name, match.strength, match.form, match.brand]
          .filter(Boolean)
          .join(" ")
      : "";
    const message = match
      ? t(
          `Hello, is ${product} available at your pharmacy today?`,
          `नमस्ते, क्या आज आपकी दुकान पर ${product} उपलब्ध है?`,
        )
      : t(
          "Hello, could you check availability at your pharmacy today? Medicine name: ",
          "नमस्ते, क्या आज आपकी दुकान पर यह दवा मिलेगी? दवा का नाम: ",
        );
    return (
      <a
        className={item ? "wa-contact wa-item" : "wa-contact wa-main"}
        href={chatUrl(whatsapp, message)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={
          item
            ? t(
                `Ask about ${product} on WhatsApp`,
                `WhatsApp पर ${product} की उपलब्धता पूछें`,
              )
            : undefined
        }
      >
        <MessageCircle aria-hidden="true" size={item ? 17 : 21} />
        {item
          ? t("Ask on WhatsApp", "WhatsApp पर पूछें")
          : t(
              "Ask About Medicine on WhatsApp",
              "WhatsApp पर दवा की उपलब्धता पूछें",
            )}
      </a>
    );
  }
  const reset = () => {
    search("");
    select("");
    filter(false);
    more(12);
  };
  const searchBox = (
    <div className="shop-search">
      <Search size={22} />
      <input
        aria-label={t("Search medicines", "दवा खोजें")}
        placeholder={t("Medicine, brand or strength", "दवा, ब्रांड या मात्रा खोजें")}
        value={term}
        onChange={(e) => {
          search(e.target.value);
          more(12);
        }}
      />
      {term && (
        <button
          onClick={() => search("")}
          aria-label={t("Clear search", "खोज हटाएँ")}
        >
          <X size={20} />
        </button>
      )}
    </div>
  );
  const long = !embedded && reviewDays(date, period) <= 0;
  const tagline =
    !p.tagline ||
    /^Your neighbourhood pharmacy\.?$/.test(p.tagline) ||
    (demo && p.tagline === "Trusted care, closer to home")
      ? hospital
        ? t("Hospital pharmacy", "अस्पताल फ़ार्मेसी")
        : t("Your neighbourhood pharmacy.", "आपके पड़ोस की फ़ार्मेसी।")
      : p.tagline;
  return (
    <div
      className={"shop " + (embedded ? "in-preview" : "")}
      lang={hi ? "hi" : "en"}
      data-accent={p.accent}
      data-design={design}
    >
      <header className="shop-nav wrap">
        <div className="shop-logo">
          {p.logo ? (
            <img src={p.logo} alt="" />
          ) : (
            <span>
              {hospital ? (
                <Hospital size={24} />
              ) : (
                <Plus strokeWidth={5} size={29} />
              )}
            </span>
          )}
          <b>{p.name}</b>
        </div>
        <nav>
          <a href={"#" + stockId}>{t("Medicines", "दवाइयाँ")}</a>
          <a href={"#" + detailsId}>{detailTitle}</a>
        </nav>
        <button type="button" className="locale" onClick={() => lang(!hi)}>
          <Languages size={18} />
          {hi ? "English" : "हिंदी"}
        </button>
        {p.phone && (
          <a
            className="shop-cta nav-call"
            aria-label={t("Call pharmacy", "कॉल करें")}
            href={phone}
          >
            <Phone size={17} />
            {t("Call pharmacy", "कॉल करें")}
          </a>
        )}
      </header>
      {banner && (
        <div className="pc-bulletin">
          <div className="wrap">
            <Megaphone size={17} />
            {banner}
          </div>
        </div>
      )}
      <div className="shop-hero">
        <div className="wrap shop-flex">
          <section>
            <div className="eyeline">
              {design === "pulse" ? (
                <Activity size={19} />
              ) : (
                <MapPin size={16} strokeWidth={2.5} />
              )}
              {p.city || p.type + " pharmacy"}
              {demo && <span> · {t("Sample store", "डेमो स्टोर")}</span>}
            </div>
            <h1>{tagline}</h1>
            {!["register", "ledger", "index", "lobby"].includes(design) && (
              <p>
                {hospital
                  ? t(
                      "Check the pharmacy list before visiting the counter.",
                      "काउंटर पर आने से पहले दवाओं की सूची देखें।",
                    )
                  : t(
                      "Check medicine availability before you visit.",
                      "आने से पहले दवा की उपलब्धता जाँचें।",
                    )}
              </p>
            )}
            {inlineSearch ? (
              searchBox
            ) : (
              <div className="shop-actions">
                <a href={"#" + stockId} className="shop-cta">
                  {design === "register" ? (
                    <ArrowDown size={18} />
                  ) : (
                    <Search size={18} />
                  )}
                  {t("Find medicine", "दवा खोजें")}
                </a>
                {address && (
                  <a
                    className="shop-cta alt"
                    href={directions}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MapPinned size={18} />
                    {t("Get directions", "रास्ता देखें")}
                  </a>
                )}
              </div>
            )}
            {whatsapp && (
              <a
                className="wa-contact wa-connect"
                href={chatUrl(whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={22} aria-hidden="true" />
                {t("Connect on WhatsApp", "WhatsApp पर संपर्क करें")}
              </a>
            )}
            {design === "pulse" && forms.length > 0 && (
              <div className="pc-categories">
                {forms.slice(0, 5).map((f) => (
                  <button
                    key={f}
                    aria-pressed={f === form}
                    onClick={() => {
                      select(f === form ? "" : f);
                      more(12);
                    }}
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
          </section>
          {design === "corner" && (
            <div className="pc-hours">
              <Clock3 size={32} />
              <div>
                <small>{t("Store hours", "दुकान का समय")}</small>
                <b>{p.hours || "—"}</b>
              </div>
            </div>
          )}
          {design === "index" && (
            <a className="pc-az" href={"#" + stockId}>
              <BookOpenText size={27} />
              <b>A–Z</b>
              <span>
                {items.length} {t("listed items", "सूचीबद्ध दवाएँ")}
              </span>
            </a>
          )}
          {design === "marigold" && (
            <a
              className="pc-postcard"
              href={address ? directions : "#" + detailsId}
              target={address ? "_blank" : undefined}
              rel="noreferrer"
            >
              <Sun size={64} strokeWidth={1.4} />
              <small>{t("Visit us", "हम तक पहुँचें")}</small>
              <b>{address || p.name}</b>
              <span>
                {p.hours} <ArrowUpRight />
              </span>
            </a>
          )}
          {design === "shelf" && (
            <div className="pc-shelves">
              {forms.length ? (
                forms.slice(0, 4).map((f, i) => {
                  const Icon = [Pill, Package, Tablets, FlaskConical][i];
                  return (
                    <button
                      key={f}
                      aria-pressed={form === f}
                      onClick={() => {
                        select(form === f ? "" : f);
                        more(12);
                        document
                          .getElementById(stockId)
                          ?.scrollIntoView({ block: "nearest" });
                      }}
                    >
                      <Icon size={28} />
                      {f}
                    </button>
                  );
                })
              ) : (
                <Package size={52} />
              )}
            </div>
          )}
          {design === "almanac" && (
            <div className="pc-edition">
              <CalendarDays size={28} />
              <small>{t("Stock bulletin", "स्टॉक बुलेटिन")}</small>
              <b>{embedded ? t("Preview", "प्रीव्यू") : formatDate(date)}</b>
              <span>
                {count} / {items.length} {t("in stock", "उपलब्ध")}
              </span>
            </div>
          )}
          {design === "lantern" && (
            <div className="pc-night">
              <Moon size={42} />
              <small>{t("Opening hours", "खुलने का समय")}</small>
              <b>{p.hours || "—"}</b>
              {p.phone ? (
                <a href={phone}>
                  <Phone size={17} /> {p.phone}
                </a>
              ) : (
                <a href={"#" + detailsId}>
                  {detailTitle} <ArrowRight size={17} />
                </a>
              )}
            </div>
          )}
          {design === "lobby" && (
            <a className="pc-locator" href={"#" + detailsId}>
              <MapPin size={38} />
              <span>
                <small>{t("Find the pharmacy", "फ़ार्मेसी का पता")}</small>
                {address || p.name}
              </span>
              <ArrowDown />
            </a>
          )}
          {design === "ledger" && (
            <div className="pc-number">
              <b>{String(items.length).padStart(2, "0")}</b>
              <small>{t("Listed items", "सूचीबद्ध दवाएँ")}</small>
            </div>
          )}
          {design === "concourse" && (
            <nav className="pc-signs">
              <a href={"#" + stockId}>
                <Pill />
                {t("Medicine list", "दवा सूची")}
                <ArrowRight />
              </a>
              <a href={"#" + detailsId}>
                <Hospital />
                {detailTitle}
                <ArrowRight />
              </a>
              {address && (
                <a href={directions} target="_blank" rel="noreferrer">
                  <MapPinned />
                  {t("Directions", "रास्ता देखें")}
                  <ArrowUpRight />
                </a>
              )}
            </nav>
          )}
          {design === "rounds" && (
            <div className="pc-shifts">
              <h3>
                <Clock3 size={18} />
                {t("Counter hours", "काउंटर का समय")}
              </h3>
              {deskSearch}
              {emptyDesks}
              {(counters.length
                ? visible
                : [{ name: detailTitle, location: address, hours: p.hours }]
              ).map((c, i) => (
                <div key={i}>
                  <span>
                    <strong>{c.name}</strong>
                    <small>{c.location}</small>
                  </span>
                  <b>{c.hours || "—"}</b>
                </div>
              ))}
            </div>
          )}
          {design === "beacon" && (
            <div className="pc-board">
              <span>
                <Activity />
                {t("Stock summary", "स्टॉक सारांश")}
              </span>
              <b>
                {count} <small>/ {items.length}</small>
              </b>
              <progress
                max={items.length || 1}
                value={count}
                aria-label={t("Items in stock", "उपलब्ध दवाएँ")}
              />
              <button
                aria-pressed={only}
                onClick={() => {
                  filter(!only);
                  more(12);
                }}
              >
                {only
                  ? t("Show all", "सभी दिखाएँ")
                  : t("Show available", "उपलब्ध दिखाएँ")}
                <ArrowDown size={16} />
              </button>
            </div>
          )}
          {design === "terrace" && <HospitalArt />}
          {design === "local" && <Shopfront name={p.name} />}
          {design === "grove" && <GardenArt />}
          {design === "atrium" && <HospitalArt />}
          {design === "reception" && (
            <div className="desk-card">
              <div>
                <Clock3 />
                <div>
                  <small>{t("Counter hours", "काउंटर का समय")}</small>
                  {p.hours || "—"}
                </div>
              </div>
              {address && (
                <a href={directions} rel="noreferrer" target="_blank">
                  <MapPin />
                  <div>
                    <small>{t("Find the desk", "काउंटर का पता")}</small>
                    {address}
                  </div>
                  <ArrowUpRight size={20} />
                </a>
              )}
            </div>
          )}
          {design === "orbit" && (
            <div className="orbit-count">
              <span>
                {items.filter((m) => m.available).length}
                <small>{t("in stock", "उपलब्ध")}</small>
              </span>
              <p>
                {t("of", "कुल")} {items.length}{" "}
                {t("listed items", "सूचीबद्ध दवाएँ")}
              </p>
            </div>
          )}
          {design === "register" && (
            <strong className="register-date">
              <Clock3 size={17} />
              {p.hours}
            </strong>
          )}
        </div>
      </div>
      {[
        "quick",
        "grove",
        "atrium",
        "pulse",
        "shelf",
        "almanac",
        "ledger",
        "terrace",
        "index",
      ].includes(design) && (
        <div className="wayfinding">
          <div className="wrap">
            {p.hours && (
              <span>
                <Clock3 size={17} />
                {p.hours}
              </span>
            )}
            {address && (
              <a href={directions} rel="noreferrer" target="_blank">
                <MapPin size={17} />
                {address}
                <ArrowUpRight size={17} />
              </a>
            )}
          </div>
        </div>
      )}
      {design !== "rounds" && counters.length > 0 && (
        <section className="pc-directions wrap">
          <h2>
            {hospital
              ? t("Pharmacy counters", "फ़ार्मेसी काउंटर")
              : t("Services & hours", "सेवाएँ और समय")}
          </h2>
          {deskSearch}
          {emptyDesks}
          <div>
            {visible.map((c, i) => (
              <article key={i}>
                <b>{c.name}</b>
                <small>
                  <MapPin size={14} />
                  {c.location}
                </small>
                <small>
                  <Clock3 size={14} />
                  {c.hours}
                </small>
              </article>
            ))}
          </div>
        </section>
      )}
      <div className="shop-grid wrap">
        <section id={stockId}>
          <div className="shop-heading">
            <h2>{t("Medicine availability", "दवाओं की उपलब्धता")}</h2>
            <span>
              <RefreshCw size={14} />
              {embedded
                ? t("Draft preview", "ड्राफ्ट")
                : t("Updated ", "अपडेट ") + formatDate(date)}
            </span>
          </div>
          {long && (
            <p className="old-stock">
              {t(
                "Stock review is due. Please check with the pharmacy before travelling.",
                "स्टॉक की समीक्षा बाकी है। आने से पहले फ़ार्मेसी से पूछें।",
              )}
            </p>
          )}
          {!inlineSearch && searchBox}
          {enquiry()}
          <div className="shop-tools">
            <label>
              <ListFilter size={16} />
              <select
                aria-label={t("Medicine form", "दवा का प्रकार")}
                value={form}
                onChange={(e) => {
                  select(e.target.value);
                  more(12);
                }}
              >
                <option value="">{t("All forms", "सभी प्रकार")}</option>
                {forms.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
            <button
              aria-pressed={only}
              onClick={() => {
                filter(!only);
                more(12);
              }}
            >
              <span />
              {t("In stock only", "सिर्फ़ उपलब्ध")}
            </button>
            <small aria-live="polite">
              {list.length}{" "}
              {t(list.length === 1 ? "result" : "results", "परिणाम")}
            </small>
          </div>
          <ul className="catalogue">
            {list.slice(0, limit).map((m, i) => {
              const glyph = /tablet/i.test(m.form)
                ? 0
                : /syrup|spray/i.test(m.form)
                  ? 1
                  : /sachet|powder/i.test(m.form)
                    ? 2
                    : /capsule/i.test(m.form)
                      ? 3
                      : 4;
              const Icon = [Tablets, FlaskConical, ShoppingBag, Pill, Package][
                glyph
              ];
              return (
                <li key={i}>
                  <span className={"dose d" + glyph}>
                    {design === "ledger" ? (
                      String(i + 1).padStart(2, "0")
                    ) : design === "index" ? (
                      m.name.charAt(0).toUpperCase()
                    ) : (
                      <Icon size={22} />
                    )}
                  </span>
                  <div>
                    <b>
                      {m.name} {m.strength}
                    </b>
                    <small>
                      {[
                        m.form,
                        m.brand,
                        m.generic?.toLowerCase() === m.name.toLowerCase()
                          ? ""
                          : m.generic,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                    {m.ptr !== undefined && m.ptc !== undefined && (
                      <small>
                        {m.manufacturer} · PTR {currency(m.ptr)} · PTC{" "}
                        {currency(m.ptc)}
                      </small>
                    )}
                    {enquiry(m)}
                  </div>
                  <strong className={m.available ? "yes" : "no"}>
                    {m.available ? (
                      <Check size={14} strokeWidth={3} />
                    ) : (
                      <Minus size={14} />
                    )}
                    {m.available
                      ? t("In stock", "उपलब्ध")
                      : t("Out of stock", "अनुपलब्ध")}
                  </strong>
                </li>
              );
            })}
          </ul>
          {!list.length && (
            <div className="no-data">
              <Search />
              <h3>
                {items.length
                  ? t("No matching medicines", "कोई दवा नहीं मिली")
                  : t("No medicines listed yet", "कोई दवा सूचीबद्ध नहीं है")}
              </h3>
              {items.length > 0 && (
                <button className="shop-cta alt" onClick={reset}>
                  {t("Clear filters", "फ़िल्टर हटाएँ")}
                </button>
              )}
            </div>
          )}
          {list.length > limit && (
            <button
              className="shop-cta alt load"
              onClick={() => more((n) => n + 12)}
            >
              {t("Show more medicines", "और दवाइयाँ देखें")}
            </button>
          )}
          <p className="shop-note">
            {t(
              "Stock can change during the day. Confirm availability with the pharmacist.",
              "स्टॉक दिन में बदल सकता है। फ़ार्मासिस्ट से पुष्टि करें।",
            )}
          </p>
        </section>
        <aside id={detailsId}>
          <section>
            <h2>{detailTitle}</h2>
            {address && (
              <div className="detail">
                <MapPin />
                <div>
                  <small>{t("Address", "पता")}</small>
                  {address}
                  <a href={directions} target="_blank" rel="noreferrer">
                    {t("View on Google Maps", "मैप पर देखें")}
                  </a>
                </div>
              </div>
            )}
            {p.hours && (
              <div className="detail">
                <Clock3 />
                <div>
                  <small>{t("Opening hours", "खुलने का समय")}</small>
                  {p.hours}
                </div>
              </div>
            )}
            {p.phone && (
              <div className="detail">
                <Phone />
                <div>
                  <small>{t("Contact", "संपर्क")}</small>
                  <a href={phone}>{p.phone}</a>
                </div>
              </div>
            )}
          </section>
          <section>
            <h2>{t("Pharmacy credentials", "फ़ार्मेसी पंजीकरण")}</h2>
            <div className="detail">
              {p.pharmacistPhoto ? (
                <img src={p.pharmacistPhoto} alt="" />
              ) : (
                <UserRound />
              )}
              <div>
                <small>{t("Registered pharmacist", "पंजीकृत फ़ार्मासिस्ट")}</small>
                {p.pharmacist || "—"}
                <small>{p.registration}</small>
              </div>
            </div>
            <div className="detail">
              <FileBadge2 />
              <div>
                <small>{t("Drug licence number", "ड्रग लाइसेंस नंबर")}</small>
                {p.licence || "—"}
              </div>
            </div>
          </section>
        </aside>
      </div>
      {!embedded && publicUrl && (
        <section
          className="wrap pc-scan"
          aria-label={t("Contact QR codes", "संपर्क के QR कोड")}
        >
          <ContactQR url={publicUrl} chat={false} hi={hi} />
          {whatsapp && <ContactQR url={chatUrl(whatsapp)} chat hi={hi} />}
        </section>
      )}
      <footer className="wrap">
        <span>
          <HeartPulse size={19} />{" "}
          {demo ? <a href="/">PharmaConnect</a> : "PharmaConnect"}
        </span>
        <p>
          {demo ? t("Illustrative data. ", "उदाहरण के लिए डेटा। ") : ""}
          {t(
            "Information only. No online orders or government certification.",
            "केवल जानकारी के लिए। ऑनलाइन ऑर्डर या सरकारी प्रमाणन नहीं।",
          )}
        </p>
      </footer>
    </div>
  );
}
