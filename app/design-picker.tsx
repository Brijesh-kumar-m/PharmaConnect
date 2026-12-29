"use client";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  LockKeyhole,
  Monitor,
  Smartphone,
  X,
} from "lucide-react";
import { designList, designs, type Design, type Kind } from "../lib/designs";
import { type PublicPage } from "../lib/pharma";
import StoreView from "./store-view";

export function example(kind: Kind): PublicPage & { illustrative: true } {
  const hospital = kind === "Hospital";
  return {
    illustrative: true,
    date: "2026-12-01T00:00:00Z",
    period: 7,
    profile: {
      notice: "Use the east entrance on Sundays.",
      noticeHi: "रविवार को पूर्वी प्रवेश द्वार का उपयोग करें।",
      counters: hospital
        ? [
            {
              name: "OPD desk",
              location: "Ground floor · A",
              hours: "9 AM – 4 PM",
            },
            {
              name: "Main dispensary",
              location: "First floor · B",
              hours: "9 AM – 8 PM",
            },
          ]
        : [
            {
              name: "Pharmacy",
              location: "Main entrance",
              hours: "9 AM – 8 PM",
            },
            {
              name: "Customer help",
              location: "Desk 2",
              hours: "10 AM – 5 PM",
            },
          ],
      name: hospital ? "Lakeview Hospital Pharmacy" : "Olive Pharmacy",
      type: kind,
      city: hospital ? "Lucknow" : "Prayagraj",
      phone: "",
      address: hospital
        ? "Ground floor · Main building"
        : "Civil Lines, Prayagraj",
      hours: "9:00 AM – 8:00 PM",
      pharmacist: "",
      pharmacistPhoto: "",
      registration: "",
      licence: "",
      logo: "",
      accent: hospital ? "blue" : "teal",
      tagline: "",
      design: hospital ? "atrium" : "grove",
    },
    items: ["ORS", "Sterile gauze", "Digital thermometer", "Saline spray"].map(
      (name, i) => ({
        name,
        form: ["Sachet", "Dressing", "Device", "Spray"][i],
        brand: "",
        strength: "",
        generic: "",
        available: i !== 2,
      }),
    ),
  };
}
function withDesign(snapshot: PublicPage, design: Design) {
  const profile = { ...snapshot.profile, design };
  if (
    !designs[design][2] &&
    "illustrative" in snapshot &&
    !profile.counterSearch
  ) {
    delete profile.notice;
    delete profile.noticeHi;
    delete profile.counters;
  }
  return { ...snapshot, profile };
}
export function Miniature({
  page,
  design,
  hi = false,
}: {
  page: PublicPage;
  design: Design;
  hi?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!;
    const resize = () =>
      el.style.setProperty("--mini-zoom", String(el.clientWidth / 1150));
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();
    return () => ro.disconnect();
  }, []);
  return (
    <div className="pc-mini" ref={box} inert aria-hidden="true">
      <div>
        <StoreView
          embedded
          key={design + hi}
          hindi={hi}
          slug=""
          snapshot={{
            ...withDesign(page, design),
            items: page.items.slice(0, 12),
          }}
        />
      </div>
    </div>
  );
}
export default function DesignPicker({
  page,
  pro = false,
  hi = false,
  selected,
  choose,
  upgrade,
  readOnly = false,
  initialTier = "All",
  hospitalPreview = false,
}: {
  page: PublicPage;
  pro?: boolean;
  hi?: boolean;
  selected?: Design;
  choose?: (id: Design) => void;
  upgrade?: () => void;
  readOnly?: boolean;
  initialTier?: string;
  hospitalPreview?: boolean;
}) {
  const [peek, setPeek] = useState<Design | null>(null);
  const [phone, setPhone] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const t = (en: string, h: string) => (hi ? h : en);
  const [tier, showTier] = useState(initialTier);
  if (
    hospitalPreview &&
    "illustrative" in page &&
    page.profile.type === "Hospital"
  ) {
    page = {
      ...page,
      profile: {
        ...page.profile,
        counterSearch: true,
        counters: [
          ...(page.profile.counters || []),
          {
            name: "Discharge desk",
            location: "Second floor · West",
            hours: "10 AM – 6 PM",
          },
          {
            name: "Inpatient pharmacy",
            location: "Third floor · C",
            hours: "8 AM – 7 PM",
          },
          {
            name: "Billing desk",
            location: "Ground floor · B",
            hours: "9 AM – 7 PM",
          },
        ],
      },
    };
  }
  const all = designList(page.profile.type);
  const count = all.filter((id) => designs[id][2]).length;
  const options = all.filter(
    (id) => tier === "All" || designs[id][2] === (tier === "Professional"),
  );
  const locked = (id: Design) => designs[id][2] && !pro;
  function open(id: Design) {
    setPeek(id);
    modal.current?.showModal();
  }
  function close() {
    modal.current?.close();
    setPeek(null);
  }
  function apply(id: Design) {
    close();
    if (locked(id)) upgrade?.();
    else choose?.(id);
  }
  const label = (id: Design) =>
    locked(id)
      ? t("View Professional", "Professional देखें")
      : selected === id
        ? t("Selected", "चुना गया")
        : t("Use template", "टेम्पलेट चुनें");
  return (
    <div className="studio">
      <div
        className="pc-tier-filters"
        role="group"
        aria-label={t("Filter by plan", "प्लान चुनें")}
      >
        {["All", "Basic", "Professional"].map((name, i) => (
          <button
            type="button"
            key={name}
            aria-pressed={tier === name}
            onClick={() => showTier(name)}
          >
            {i === 0 ? t("All", "सभी") : name}{" "}
            <b>{[all.length, all.length - count, count][i]}</b>
          </button>
        ))}
      </div>
      <div className="pc-designs">
        {options.map((id) => (
          <article className="pc-card" key={id} data-selected={selected === id}>
            <div className="pc-thumb">
              <Miniature design={id} hi={hi} page={page} />
              <button
                type="button"
                className="pc-open"
                aria-label={t("Preview ", "प्रीव्यू ") + designs[id][0]}
                onClick={() => open(id)}
              >
                <span>
                  <Eye size={14} /> {t("Preview", "प्रीव्यू")}
                </span>
              </button>
            </div>
            <div className="pc-card-copy">
              <div>
                <h3>{designs[id][0]}</h3>
                <span className={designs[id][2] ? "pc-tier pro" : "pc-tier"}>
                  {designs[id][2] ? (
                    <>
                      <Crown size={13} /> Professional
                    </>
                  ) : (
                    "Basic"
                  )}
                </span>
              </div>
              <p>{designs[id][hi ? 4 : 3]}</p>
              {choose && (
                <button
                  type="button"
                  className="btn outline"
                  aria-label={label(id) + " · " + designs[id][0]}
                  onClick={() => apply(id)}
                  disabled={readOnly || id === selected}
                >
                  {locked(id) ? (
                    <LockKeyhole size={14} />
                  ) : selected === id ? (
                    <Check size={16} />
                  ) : null}
                  {label(id)}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      <dialog
        ref={modal}
        className="pc-window"
        onClose={() => setPeek(null)}
        aria-label={t("Website template preview", "वेबसाइट प्रीव्यू")}
      >
        {peek && (
          <>
            <div className="pc-toolbar">
              <button
                onClick={() =>
                  open(
                    options[
                      (options.indexOf(peek) + options.length - 1) %
                        options.length
                    ],
                  )
                }
                aria-label="Previous template"
              >
                <ChevronLeft size={18} />
              </button>
              <b>{designs[peek][0]}</b>
              <button
                onClick={() =>
                  open(options[(options.indexOf(peek) + 1) % options.length])
                }
                aria-label="Next template"
              >
                <ChevronRight size={18} />
              </button>
              <div className="pc-spacer" />
              <button
                className="pc-size"
                aria-pressed={!phone}
                aria-label="Desktop preview"
                onClick={() => setPhone(false)}
              >
                <Monitor size={17} />
              </button>
              <button
                className="pc-size"
                aria-pressed={phone}
                aria-label="Phone preview"
                onClick={() => setPhone(true)}
              >
                <Smartphone size={17} />
              </button>
              <button onClick={close} aria-label="Close preview">
                <X size={20} />
              </button>
            </div>
            <div className="pc-demo-frame" key={peek} data-phone={phone}>
              <StoreView
                embedded
                hindi={hi}
                snapshot={withDesign(page, peek)}
                slug=""
              />
            </div>
            <div className="pc-apply">
              <span>
                {hospitalPreview
                  ? "Hospital"
                  : designs[peek][2]
                    ? "Professional"
                    : "Basic"}{" "}
                ·{" "}
                {choose
                  ? t("Draft preview", "ड्राफ्ट")
                  : t("Illustrative content", "उदाहरण")}
              </span>
              {!choose && (
                <a href="/pricing#plans" className="pc-pricing-link">
                  {t("Compare plans", "प्लान देखें")}
                </a>
              )}
              {choose && !readOnly && (
                <button
                  className="btn primary"
                  disabled={selected === peek}
                  onClick={() => apply(peek)}
                >
                  {label(peek)}
                </button>
              )}
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
