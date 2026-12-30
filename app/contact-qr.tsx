import { memo } from "react";
import { Globe, MessageCircle } from "lucide-react";
import { qrSVG } from "../lib/qr";

export const qrLabels = (hi: boolean, chat: boolean) =>
  chat
    ? hi
      ? "WhatsApp पर संपर्क करें"
      : "Scan to Connect on WhatsApp"
    : hi
      ? "वेबसाइट खोलें"
      : "Scan to Open Website";

// Only qrSVG's generated module geometry enters the SVG, never user text.
export const ContactQR = memo(function ContactQR({
  url,
  chat,
  hi,
}: {
  url: string;
  chat: boolean;
  hi: boolean;
}) {
  const title = qrLabels(hi, chat);
  const Icon = chat ? MessageCircle : Globe;
  return (
    <div className="pc-qr-face" data-kind={chat ? "whatsapp" : "website"}>
      <strong>
        <Icon aria-hidden="true" size={21} />
        {title}
      </strong>
      <div
        className="pc-qr-code"
        role="img"
        aria-label={title + " QR"}
        dangerouslySetInnerHTML={{ __html: qrSVG(url) }}
      />
    </div>
  );
});
