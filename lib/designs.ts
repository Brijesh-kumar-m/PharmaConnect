export const designs = {
  local: [
    "Neighbourhood",
    "Retail",
    false,
    "An illustrated shopfront with directions and a stock list.",
    "स्टोर की झलक, रास्ता और स्टॉक सूची।",
  ],
  quick: [
    "Quick Find",
    "Retail",
    false,
    "Search first, with a compact list for small screens.",
    "छोटी स्क्रीन के लिए सीधी खोज और सूची।",
  ],
  grove: [
    "Grove",
    "Retail",
    true,
    "Botanical artwork, editorial type and product cards.",
    "पत्तियों की कलाकृति और दवाओं के कार्ड।",
  ],
  orbit: [
    "Orbit",
    "Retail",
    true,
    "A dark header with live filters and a stock overview.",
    "गहरे रंग का हेडर, फ़िल्टर और स्टॉक सारांश।",
  ],
  reception: [
    "Reception",
    "Hospital",
    false,
    "A clear welcome desk with hours and location.",
    "फ़ार्मेसी का समय और काउंटर की जानकारी।",
  ],
  register: [
    "Register",
    "Hospital",
    false,
    "Compact hospital directory with a price list.",
    "अस्पताल के लिए संक्षिप्त मूल्य सूची।",
  ],
  atrium: [
    "Atrium",
    "Hospital",
    true,
    "A hospital illustration with a patient information panel.",
    "अस्पताल का चित्र और आगंतुकों की जानकारी।",
  ],
  pulse: [
    "Pulse",
    "Hospital",
    true,
    "A high-contrast search desk with medicine categories.",
    "दवा की श्रेणी के साथ खोज और जानकारी।",
  ],
} as const;
export type Design = keyof typeof designs;
export const designIds = Object.keys(designs) as [Design, ...Design[]];
export type Kind = "Retail" | "Hospital";
export const designList = (kind: Kind) =>
  designIds.filter((k) => designs[k][1] === kind);
export const fallback = (kind: Kind): Design =>
  kind === "Hospital" ? "reception" : "local";
export function available(
  kind: Kind,
  design: Design | undefined,
  pro: boolean,
) {
  if (design === undefined) return true;
  return (
    Object.hasOwn(designs, design) &&
    designs[design][1] === kind &&
    (!designs[design][2] || pro)
  );
}
export function displayDesign(
  kind: Kind,
  design: Design | undefined,
  pro: boolean,
) {
  return design && available(kind, design, pro) ? design : fallback(kind);
}
export function professional(
  s: { plan: string; planUntil?: string },
  now = Date.now(),
) {
  return (
    (s.plan === "Professional" || s.plan === "Hospital") &&
    !!s.planUntil &&
    Date.parse(s.planUntil) > now
  );
}
export const subscriptionDays = 30;
