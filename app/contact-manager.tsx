"use client";
import { useState, useRef, useEffect, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  Copy,
  Download,
  Eye,
  Printer,
  MessageCircle,
  X,
} from "lucide-react";
import type { Profile } from "../lib/pharma";
import { approvedWhatsApp, chatUrl, whatsappDigits } from "../lib/whatsapp";
import { qrSVG } from "../lib/qr";
import { ContactQR, qrLabels } from "./contact-qr";
import { posterPNG } from "./qr-poster";

const brand = { teal: "#00675d", blue: "#174ca1", purple: "#6735a1" };
type AssetProps = {
  profile: Profile;
  hi: boolean;
  chat: boolean;
  url: string;
  slug: string;
  busy: boolean;
  downloaded: () => void;
  copy: (url: string) => void;
};
function Asset({
  profile,
  hi,
  chat,
  url,
  slug,
  busy,
  downloaded,
  copy,
}: AssetProps) {
  const [preview, setPreview] = useState("");
  const [printing, setPrinting] = useState<"poster" | "sticker" | null>(null);
  const [error, setError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  const label = qrLabels(hi, chat);
  const purpose = chat ? "WhatsApp" : t("Website", "वेबसाइट");
  const file = slug + (chat ? "-whatsapp-qr" : "-website-qr");
  const contact = chat ? "+" + approvedWhatsApp(profile) : url;
  useEffect(() => {
    if (preview && !printing) dialog.current?.showModal();
  }, [preview, printing]);
  const generate = async (
    action: "download" | "preview" | "poster" | "sticker",
  ) => {
    try {
      setError(false);
      const src = await posterPNG(
        profile.name,
        label,
        url,
        chat ? "#06703c" : brand[profile.accent],
        contact,
      );
      if (action === "download") {
        const a = document.createElement("a");
        a.href = src;
        a.download = file + ".png";
        a.click();
        downloaded();
      } else {
        setPrinting(action === "preview" ? null : action);
        setPreview(src);
      }
    } catch {
      setError(true);
    }
  };
  useEffect(() => {
    if (!printing) return;
    const clear = () => {
      setPrinting(null);
      setPreview("");
    };
    window.addEventListener("afterprint", clear);
    return () => window.removeEventListener("afterprint", clear);
  }, [printing]);
  return (
    <article className="panel pc-qr-asset" aria-label={purpose + " QR"}>
      <ContactQR url={url} hi={hi} chat={chat} />
      <div className="pc-qr-destination">
        <a href={url} target="_blank" rel="noopener noreferrer">
          {contact}
          <ArrowUpRight size={16} />
        </a>
        <button
          className="icon-btn"
          type="button"
          aria-label={t("Copy link", "लिंक कॉपी करें")}
          onClick={() => copy(url)}
        >
          <Copy size={18} />
        </button>
      </div>
      <div className="pc-qr-tools">
        <button
          className="btn primary"
          disabled={busy}
          onClick={() => generate("download")}
        >
          <Download size={17} />
          {t("Download PNG", "PNG डाउनलोड करें")}
        </button>
        <button className="btn" onClick={() => generate("preview")}>
          <Eye size={17} />
          {t("Preview", "पहले देखें")}
        </button>
        <button className="btn" onClick={() => generate("poster")}>
          <Printer size={17} />
          {t("Print QR", "QR प्रिंट करें")}
        </button>
      </div>
      <details>
        <summary>{t("More formats", "अन्य विकल्प")}</summary>
        <div className="pc-qr-tools">
          <a
            className="btn"
            href={
              "data:image/svg+xml;charset=utf-8," +
              encodeURIComponent(qrSVG(url))
            }
            download={file + ".svg"}
            onClick={downloaded}
          >
            {t("Download QR SVG", "SVG डाउनलोड करें")}
          </a>
          <button className="btn" onClick={() => generate("sticker")}>
            {t("Print counter sticker", "काउंटर स्टिकर प्रिंट करें")}
          </button>
        </div>
      </details>
      {error && (
        <p role="alert">
          {t(
            "Could not create this poster. Please retry.",
            "पोस्टर नहीं बन पाया। फिर कोशिश करें।",
          )}
        </p>
      )}
      {preview && !printing && (
        <dialog
          className="pc-qr-preview"
          ref={dialog}
          onClose={() => setPreview("")}
          aria-label={label}
        >
          <button
            className="icon-btn"
            onClick={() => dialog.current?.close()}
            aria-label={t("Close", "बंद करें")}
          >
            <X />
          </button>
          <img alt={label} src={preview} />
        </dialog>
      )}
      {printing &&
        preview &&
        createPortal(
          <div className="pc-qr-print" data-format={printing}>
            <img src={preview} alt={label} onLoad={() => window.print()} />
          </div>,
          document.body,
        )}
    </article>
  );
}

type Props = {
  draft: Profile;
  live?: Profile;
  hi: boolean;
  busy: boolean;
  local: boolean;
  dirty: boolean;
  slug: string;
  url: string;
  change: (patch: Partial<Profile>) => void;
  save: (e: FormEvent) => void;
  review: () => void;
  downloaded: () => void;
  copy: (url: string) => void;
};
export default function ContactManager({
  draft,
  live,
  hi,
  busy,
  local,
  dirty,
  slug,
  url,
  change,
  save,
  review,
  downloaded,
  copy,
}: Props) {
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  const number = draft.whatsapp?.trim() || "";
  const valid = whatsappDigits(number);
  const enabled = !!draft.whatsappEnabled;
  const error = !!(enabled || number) && !valid;
  const current = live ? approvedWhatsApp(live) : "";
  const contactChanged = current !== approvedWhatsApp(draft);
  return (
    <div className="pc-qr-management" lang={hi ? "hi" : "en"}>
      <div className="page-heading">
        <div>
          <h1>
            {t(
              "Website & WhatsApp / QR Management",
              "वेबसाइट और WhatsApp के QR कोड",
            )}
          </h1>
          <p>
            {t(
              "Save a draft, then review and publish the website to change the contact shown to customers.",
              "पहले बदलाव सेव करें। फिर वेबसाइट जाँचकर प्रकाशित करें। तभी ग्राहकों को नया नंबर दिखेगा।",
            )}
          </p>
        </div>
      </div>
      <form className="panel pc-contact-form" onSubmit={save}>
        <h2>
          <MessageCircle size={22} />{" "}
          {t("Pharmacy WhatsApp", "दुकान का WhatsApp")}
        </h2>
        <label className="field">
          <span>
            {t("WhatsApp number with country code", "देश कोड सहित WhatsApp नंबर")}
          </span>
          <input
            id="store-whatsapp"
            type="tel"
            autoComplete="off"
            maxLength={32}
            value={draft.whatsapp ?? ""}
            onChange={(e) => change({ whatsapp: e.target.value })}
            placeholder="+91  •••••  •••••"
            aria-invalid={error}
            aria-describedby="wa-help"
          />
          <small id="wa-help" className={error ? "med-error" : "tiny"}>
            {error
              ? t(
                  "Enter a valid number with country code, or turn off enquiries and leave it blank.",
                  "देश कोड के साथ सही नंबर डालें या सुविधा बंद करके नंबर खाली छोड़ें।",
                )
              : t(
                  "India uses +91. Only use a number you want customers to see.",
                  "भारत के लिए +91 लगाएँ। वही नंबर दें जो ग्राहकों को दिखाना चाहते हैं।",
                )}
          </small>
        </label>
        <div className="pc-qr-enable">
          <label>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => change({ whatsappEnabled: e.target.checked })}
            />
            {t("Enable WhatsApp enquiries", "WhatsApp पर पूछताछ चालू करें")}
          </label>
          {enabled && valid && (
            <a
              className="btn"
              target="_blank"
              rel="noopener noreferrer"
              href={chatUrl(valid)}
            >
              {t("Test WhatsApp link", "WhatsApp लिंक जाँचें")}
              <ArrowUpRight size={16} />
            </a>
          )}
        </div>
        <div className="pc-qr-tools">
          <button
            className="btn primary"
            type="submit"
            disabled={busy || !dirty}
          >
            {t("Save draft", "ड्राफ़्ट सेव करें")}
          </button>
          <button
            className="btn"
            type="button"
            disabled={busy || dirty}
            onClick={review}
          >
            {t("Review website", "वेबसाइट जाँचें")}
          </button>
        </div>
        {contactChanged && (
          <p role="status">
            {t(
              "The public contact will change only after you publish the full website. Replace older printed WhatsApp codes after changing or disabling a number.",
              "पूरी वेबसाइट प्रकाशित करने पर ही संपर्क बदलेगा। नंबर बदलने या बंद करने पर पुराने WhatsApp वाले पोस्टर हटा दें।",
            )}
          </p>
        )}
      </form>
      <h2>
        {local
          ? t("Local preview codes", "इस ब्राउज़र के नमूना QR")
          : t("Published QR codes", "प्रकाशित QR कोड")}
      </h2>
      {local && (
        <p>
          {t(
            "This demo website link works only in this browser. Use a published website for printed signs.",
            "डेमो का वेबसाइट लिंक सिर्फ़ इस ब्राउज़र में चलेगा। पोस्टर के लिए प्रकाशित वेबसाइट का लिंक इस्तेमाल करें।",
          )}
        </p>
      )}
      {!live ? (
        <p className="panel">
          {t(
            "Publish and activate your pharmacy website to get its QR codes.",
            "QR पाने के लिए दुकान की वेबसाइट प्रकाशित और चालू करें।",
          )}
        </p>
      ) : (
        <div
          className="pc-qr-grid"
          style={{ "--pc-brand": brand[live.accent] } as React.CSSProperties}
        >
          <Asset
            key={url + hi}
            profile={live}
            url={url}
            chat={false}
            {...{ slug, hi, busy, copy, downloaded }}
          />
          {current ? (
            <Asset
              key={current + String(hi)}
              profile={live}
              url={chatUrl(current)}
              chat
              {...{ slug, hi, busy, copy, downloaded }}
            />
          ) : (
            <div className="panel pc-qr-empty">
              <MessageCircle size={32} />
              <h3>{t("WhatsApp is off", "WhatsApp बंद है")}</h3>
              <p>
                {t(
                  "Enable enquiries and publish the website to get your WhatsApp QR code.",
                  "पूछताछ चालू करके वेबसाइट प्रकाशित करें। फिर यहाँ WhatsApp का QR कोड दिखेगा।",
                )}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
