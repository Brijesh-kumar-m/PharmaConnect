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
  corner: [
    "Corner",
    "Retail",
    false,
    "Opening times beside a quick stock search.",
    "खोज के पास स्टोर का समय।",
  ],
  index: [
    "Index",
    "Retail",
    false,
    "A compact, alphabetised medicine directory.",
    "नाम के क्रम में दवाओं की सूची।",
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
  marigold: [
    "Marigold",
    "Retail",
    true,
    "Sunlit store card with a map shortcut and tiled stock.",
    "स्टोर का पता, मैप और स्टॉक के कार्ड।",
  ],
  shelf: [
    "Shelf",
    "Retail",
    true,
    "Browse by medicine form with illustrated shortcuts.",
    "दवा के प्रकार के अनुसार चित्रों से खोजें।",
  ],
  almanac: [
    "Almanac",
    "Retail",
    true,
    "An editorial layout with a dated stock bulletin.",
    "तारीख़ के साथ अख़बार शैली में स्टॉक।",
  ],
  lantern: [
    "Lantern",
    "Retail",
    true,
    "Night palette with hours and direct contact in focus.",
    "गहरे रंगों में समय और संपर्क पर ध्यान।",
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
  lobby: [
    "Lobby",
    "Hospital",
    false,
    "A counter locator with a compact search bar.",
    "काउंटर का पता और दवा की खोज।",
  ],
  ledger: [
    "Ledger",
    "Hospital",
    false,
    "A numbered index for an alphabetical price list.",
    "वर्णमाला के अनुसार क्रमांक वाली मूल्य सूची।",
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
  concourse: [
    "Concourse",
    "Hospital",
    true,
    "Wayfinding signs with direct links to each section.",
    "हर सेक्शन तक जाने के लिए दिशा संकेत।",
  ],
  rounds: [
    "Rounds",
    "Hospital",
    true,
    "A shift board for pharmacy counters and hours.",
    "हर काउंटर के लिए अलग समय सूची।",
  ],
  beacon: [
    "Beacon",
    "Hospital",
    true,
    "Stock summary with a prominent availability filter.",
    "स्टॉक सारांश और उपलब्धता फ़िल्टर।",
  ],
  terrace: [
    "Terrace",
    "Hospital",
    true,
    "A green campus panorama with a wide catalogue.",
    "हरे रंग में अस्पताल का दृश्य और विस्तृत सूची।",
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
export const plans = ["Basic", "Professional", "Hospital"] as const;
export type Plan = (typeof plans)[number];
export const rates: Record<Plan, number> = {
  Basic: 199,
  Professional: 399,
  Hospital: 799,
};
export const counterLimits: Record<Plan, number> = {
  Basic: 0,
  Professional: 4,
  Hospital: 12,
};
type Subscription = { plan: string; planUntil?: string };
export function activePlan(s: Subscription, now = Date.now()): Plan {
  if (
    (s.plan === "Professional" || s.plan === "Hospital") &&
    s.planUntil &&
    Date.parse(s.planUntil) > now
  )
    return s.plan;
  return "Basic";
}
export function professional(s: Subscription, now = Date.now()) {
  return activePlan(s, now) !== "Basic";
}
export const subscriptionDays = 30;
