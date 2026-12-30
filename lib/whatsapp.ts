import { parsePhoneNumberFromString } from "libphonenumber-js/min";

// Only accept a complete number. Do not extract a number out of a URL or note.
export function whatsappDigits(input?: string) {
  if (!input || typeof input !== "string" || input.length > 32) return "";
  const compact = input.replace(/[ ()-]/g, "");
  const number = /^(?:91|0)?([1-9]\d{9})$/.exec(compact);
  const international = number ? "+91" + number[1] : compact;
  if (!/^\+[1-9]\d{7,14}$/.test(international)) return "";
  const parsed = parsePhoneNumberFromString(international);
  return parsed?.isValid() && parsed.number === international
    ? international.slice(1)
    : "";
}

type Contact = { whatsapp?: string; whatsappEnabled?: boolean };
export function approvedWhatsApp(profile: Contact) {
  return profile.whatsappEnabled === true
    ? whatsappDigits(profile.whatsapp)
    : "";
}

export function chatUrl(digits: string, message = "") {
  return (
    "https://wa.me/" +
    digits +
    (message ? "?text=" + encodeURIComponent(message) : "")
  );
}
