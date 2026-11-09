import React, { useEffect, useRef, useState, useCallback } from "react";
import { motion } from "motion/react";
import {
  ShieldCheck,
  Zap,
  HeadphonesIcon,
  FileCheck2,
  Globe2,
  Lock,
  Award,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

/* ─── Scroll-reveal helper ─────────────────────────────────────────── */
const revealUp = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
};

/**
 * Formation — Why Use Our Platform Section
 * Six-pillar single-row self-scrolling carousel with prev/next controls.
 * Palette: #373461 · #D4A954 · #0A1F1C · #F7F5F0
 */

const TAGLINE = "Nigeria's corporate compliance infrastructure";

const DESCRIPTION_PARAS = [
  "Formation was established with a singular mandate: to eliminate the institutional friction that has historically prevented Nigerian entrepreneurs from converting ambition into legally constituted enterprises. We operate as a fully accredited Corporate Affairs Commission filing agent, embedding compliance expertise, proprietary technology, and dedicated relationship management into a single, cohesive platform.",
  
];

// Icons are stored as plain strings since JSON can't hold a component
// reference — this maps that string back to the actual icon component.
const REASON_ICON_MAP = { ShieldCheck, Zap, HeadphonesIcon, FileCheck2, Globe2, Lock };

const DEFAULT_REASONS = [
  {
    id: "compliance",
    icon: ShieldCheck,
    title: "Full Statutory Compliance",
    body: "Every filing is handled in strict accordance with the Companies and Allied Matters Act (CAMA 2020) and current CAC directives. ",
    highlight: true,
  },
  {
    id: "speed",
    icon: Zap,
    title: "Accelerated Processing Pipeline",
    body: "Our direct integration with CAC's e-filing portal removes manual queuing delays. Standard business name registrations are completed within 24–48 working hours.",
    highlight: false,
  },
  {
    id: "advisory",
    icon: HeadphonesIcon,
    title: "Dedicated Corporate Advisory",
    body: "Each client is assigned a named DAS Formation advisor — a qualified corporate services professional who provides structured guidance on entity type selection, post-incorporation obligations, and growth-stage restructuring considerations.",
    highlight: false,
  },
  {
    id: "documents",
    icon: FileCheck2,
    title: "Certified Document Management",
    body: "All statutory instruments — including Memoranda and Articles of Association, CAC certificates, and board resolutions — are securely stored in your Formation vault and retrievable on demand, eliminating costly certified-copy requests.",
    highlight: false,
  },
  {
    id: "pan-nigeria",
    icon: Globe2,
    title: "Pan-Nigeria Registered Coverage",
    body: "Operational presence across Lagos, Abuja, Port Harcourt, Kano, and Enugu enables us to serve enterprises in every geopolitical zone and provide regionally compliant registered office addresses where required.",
    highlight: false,
  },
  {
    id: "privacy",
    icon: Lock,
    title: "Principal Privacy & Data Sovereignty",
    body: "Director and shareholder information submitted through Formation is managed under a strict data governance policy. Your personal address never appears on public CAC records — our registered office infrastructure ensures complete principal privacy.",
    highlight: false,
  },
];

const DEFAULT_TRUST_PARTNERS = [
  { abbr: "CAC",  sub: "Accredited Filing Agent", logo: "/images/accreditations/cac.svg" },
  { abbr: "FIRS", sub: "Registered Partner",      logo: "/images/accreditations/firs.svg" },
  { abbr: "NDPC", sub: "Compliant Platform",      logo: "/images/accreditations/ndpc.svg" },
  { abbr: "SEC",  sub: "Recognised Agent",        logo: "/images/accreditations/sec.svg" },
  { abbr: "NBA",  sub: "Member Firm",             logo: "/images/accreditations/nba.svg" },
];

/* ── Animated counter ─────────────────────────────────────────────── */
function useCountUp(target, duration = 1800) {
  const [count, setCount]       = useState(0);
  const [triggered, setTrig]    = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setTrig(true); obs.disconnect(); } },
      { threshold: 0.3 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!triggered) return;
    let start = null;
    const step = (ts) => {
      if (!start) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      setCount(Math.floor((1 - Math.pow(1 - p, 3)) * target));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [triggered, target, duration]);

  return { count, ref };
}

function StatCounter({ value, suffix = "", label }) {
  const { count, ref } = useCountUp(value);
  return (
    <div ref={ref} className="text-center">
      <p className="font-serif text-3xl font-semibold tracking-tight text-[#0A1F1C] sm:text-4xl lg:text-5xl">
        <span>{count.toLocaleString()}</span><span className="text-[#373461]">{suffix}</span>
      </p>
      <p className="mt-2 text-sm leading-snug text-[#0A1F1C]/55">{label}</p>
    </div>
  );
}

/* ── Carousel card ────────────────────────────────────────────────── */
function ReasonCard({ reason, isActive, linkLabel = "Learn more", linkHref = "/business-registration" }) {
  const Icon = reason.icon;

  if (reason.highlight) {
    return (
      <div
        className="relative flex h-full flex-col overflow-hidden rounded-3xl bg-[#373461] p-8 text-white shadow-xl shadow-[#373461]/25 transition-transform duration-300"
        style={{ transform: isActive ? "scale(1)" : "scale(0.97)" }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-10"
          style={{
            background:
              "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
          }}
        />
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15">
          <Icon size={22} className="text-white" />
        </span>
        <h3 className="mt-4 font-serif text-lg font-semibold leading-snug sm:mt-5 sm:text-xl">{reason.title}</h3>
        {/* <p className="mt-3 flex-1 text-[15px] leading-relaxed text-white/75">{reason.body}</p> */}
        <a href={linkHref} className="mt-6 flex items-center gap-1.5 text-sm font-semibold text-[#D4A954]">
          {linkLabel} <ArrowRight size={14} />
        </a>
      </div>
    );
  }

  return (
    <div
      className={`${isActive ? "relative flex h-full flex-col overflow-hidden rounded-3xl bg-[#373461] p-8 text-white shadow-xl shadow-[#373461]/25 transition-transform duration-300" : "group flex h-full flex-col rounded-3xl border border-[#0A1F1C]/8 bg-white p-8 shadow-sm transition-all duration-300 hover:border-[#373461]/25 hover:shadow-lg hover:shadow-[#373461]/8"}`}
      style={{ transform: isActive ? "scale(1)" : "scale(0.97)" }}
    >
        {isActive && (
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-10"
                style={{
                    background:
                    "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
                }}
            />
        )}
      <span className={`${isActive ? "flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15" : "flex h-16 w-16 items-center justify-center rounded-2xl bg-[#373461]/8 transition-colors group-hover:bg-[#373461]/15"}`}>
        <Icon size={22} className={`${isActive ? "text-white" : "text-[#373461]"}`} />
      </span>
      <h3 className={`mt-4 font-serif text-lg font-semibold leading-snug sm:mt-5 sm:text-xl ${isActive ? "text-white" : "text-[#0A1F1C]"}`}>
        {reason.title}
      </h3>
      {/* <p className="mt-3 flex-1 text-[15px] leading-relaxed text-[#0A1F1C]/65">{reason.body}</p> */}
      <a href={linkHref} className={`mt-6 flex items-center gap-1.5 text-sm font-semibold ${isActive ? "text-[#D4A954]" : "text-[#373461] opacity-0 group-hover:opacity-100 transition-opacity"}`}>
        {linkLabel} <ArrowRight size={14} />
      </a>
    </div>
  );
}

/* ── Main export ──────────────────────────────────────────────────── */
const DEFAULT_STATS = [
  { value: 5200, suffix: "+", label: "Companies incorporated" },
  { value: 1500, suffix: "+", label: "Businesses incorporated" },
  { value: 98, suffix: "%", label: "Client satisfaction rate" },
  { value: 9, suffix: "", label: "Years of CAC expertise" },
];

export default function WhyFormation({ content = {} }) {
  const tagline = content.tagline ?? TAGLINE;
  const label = content.label ?? "Why DAS Formation";
  const headingLead = content.headingLead ?? "The institutional backbone behind";
  const headingHighlight = content.headingHighlight ?? "Nigeria's fastest-growing enterprises";
  const STATS = content.stats?.length ? content.stats : DEFAULT_STATS;
  const pillarsHighlight = content.pillarsHighlight ?? "Six pillars";
  const pillarsText = content.pillarsText ?? "that distinguish Formation from conventional registration intermediaries.";
  const reasonLinkLabel = content.reasonLinkLabel ?? "Learn more";
  const reasonLinkHref = content.reasonLinkHref ?? "/business-registration";
  const trustLabel = content.trustLabel ?? "Regulatory accreditations & institutional affiliations";
  const descriptionParas = content.descriptionParas?.length ? content.descriptionParas : DESCRIPTION_PARAS;
  const REASONS = content.reasons?.length
    ? content.reasons.map((r) => ({ ...r, icon: REASON_ICON_MAP[r.icon] || ShieldCheck }))
    : DEFAULT_REASONS;
  const TRUST_PARTNERS = content.trustPartners?.length ? content.trustPartners : DEFAULT_TRUST_PARTNERS;

  // Card width scales down on small screens so a card never overflows
  // the viewport (fixed 340px was wider than most phones).
  const [cardW, setCardW] = useState(340);
  useEffect(() => {
    function computeCardW() {
      const vw = window.innerWidth;
      if (vw < 400) return Math.round(vw - 96); // room for both edge fades
      if (vw < 640) return 300;
      return 340;
    }
    const update = () => setCardW(computeCardW());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const CARD_W      = cardW;  // px — visible card width, responsive
  const CARD_H      = 250;    // px — visible card height
  const GAP         = 20;     // px — gap between cards
  const STEP        = CARD_W + GAP;
  const TOTAL       = REASONS.length;
  const AUTO_MS     = 3200;  // auto-advance interval

  const [active, setActive]     = useState(0);
  const [paused, setPaused]     = useState(false);
  const [animDir, setAnimDir]   = useState(null); // "left" | "right" | null
  const [barRun, setBarRun]     = useState(0);    // bumps whenever the progress bar should restart
  useEffect(() => { setBarRun((n) => n + 1); }, [active, paused]);
  const trackRef                = useRef(null);
  const autoRef                 = useRef(null);

  /* Scroll track to card index */
  const scrollTo = useCallback((idx) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * STEP, behavior: "smooth" });
  }, [STEP]);

  /* Navigate */
  const goTo = useCallback((idx, dir) => {
    const next = (idx + TOTAL) % TOTAL;
    setAnimDir(dir);
    setActive(next);
    scrollTo(next);
    setTimeout(() => setAnimDir(null), 400);
  }, [TOTAL, scrollTo]);

  const prev = () => goTo(active - 1, "left");
  const next = () => goTo(active + 1, "right");

  /* Auto-advance */
  useEffect(() => {
    if (paused) { clearInterval(autoRef.current); return; }
    autoRef.current = setInterval(() => goTo(active + 1, "right"), AUTO_MS);
    return () => clearInterval(autoRef.current);
  }, [active, paused, goTo]);

  /* Sync active index when user manually swipes/scrolls */
  const onScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const idx = Math.round(el.scrollLeft / STEP);
    setActive(idx);
  }, [STEP]);

  return (
    <section className="bg-white font-sans antialiased">
      <div className="h-px bg-linear-to-r from-transparent via-[#0A1F1C]/10 to-transparent" />

      {/* ── Company description ── */}
      <div className="mx-auto max-w-7xl px-6 pb-0 pt-20 lg:px-10 lg:pt-24">
        <motion.div {...revealUp} className="flex flex-col md:flex-row gap-6 md:gap-10 w-full mx-auto mb-2">
          <div className="relative bg-[#373461] flex flex-col overflow-hidden w-full md:w-auto md:shrink-0 rounded-3xl shadow-sm shadow-[#373461]/25">
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-10"
                style={{
                    background:
                    "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
                }}
            />
            <h1 className="text-xl sm:text-2xl relative block py-5 px-5 sm:py-10 sm:px-7 font-semibold tracking-tight text-center md:text-start text-white">
              {label}
            </h1>
          </div>
          <div>
            <h2 className="font-serif text-[1.6rem] font-bold sm:font-normal mb-4 text-center md:text-start leading-[1.15] tracking-tight text-[#0A1F1C] sm:text-4xl lg:text-[3rem]">
              {headingLead}{" "}
              <span className="italic text-[#373461]">{headingHighlight}</span>
            </h2>
            <div className="flex flex-col justify-center gap-5">
              {descriptionParas.map((para, i) => (
                <p key={i} className="text-[15px] leading-[1.7] sm:text-[16px] sm:leading-[1.8] text-[#0A1F1C]/70 text-center md:text-start">{para}</p>
              ))}
            </div>
          </div>
        </motion.div>

        <motion.div {...revealUp} className="py-20 items-center flex flex-wrap gap-10 ">

          {/* Left */}
          <div className="w-full ">
            {/* <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#373461]/20 bg-white px-4 py-2 shadow-sm">
              <Award size={15} className="text-[#D4A954]" />
              <span className="text-sm font-semibold text-[#0A1F1C]">{tagline}</span>
            </div> */}
            <motion.div {...revealUp} className="w-full flex items-center justify-center ">
                <div className="grid items-center grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-6 gap-y-10 border-[#0A1F1C]/10 ">
                    {STATS.map((st, i) => (
                      <StatCounter key={i} value={Number(st.value) || 0} suffix={st.suffix ?? ""} label={st.label} />
                    ))}
                </div>
            </motion.div>
          </div>

          {/* Right */}
          {/* <div className="flex flex-col justify-center gap-5">
            {descriptionParas.map((para, i) => (
              <p key={i} className="text-[15px] leading-[1.7] sm:text-[16px] sm:leading-[1.8] text-[#0A1F1C]/70">{para}</p>
            ))}
            <blockquote className="mt-2 border-l-4 border-[#D4A954] pl-5">
              <p className="font-serif text-[1.05rem] italic leading-relaxed text-[#0A1F1C]/80">
                "We do not merely process filings — we architect the legal foundations upon which
                sustainable Nigerian enterprises are built."
              </p>
              <cite className="mt-2 block text-sm font-semibold not-italic text-[#0A1F1C]/50">
                — Formation Advisory Council
              </cite>
            </blockquote>
          </div> */}
        </motion.div>
      </div>

      {/* ══════════════════════════════════
          CAROUSEL
      ══════════════════════════════════ */}
      {/* onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)} */}
      <div
        className="mx-auto max-w-7xl px-6 pb-8 pt-16 lg:px-10 lg:pt-20 bg-gray-100"
        
      >
        {/* Header row: label left · prev/next right */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-[200px] flex-1">
            {/* ── Progress bar (auto-scroll timer) ── */}
            <div className="h-[3px] mb-4 w-48 overflow-hidden rounded-full bg-[#0A1F1C]/10">
              <div
                className="h-full rounded-full bg-[#373461]"
                style={{
                  // Restarts by switching between two identical keyframes. It used to
                  // restart by changing `key`, which removed and re-added this node
                  // every few seconds and could throw NotFoundError (removeChild)
                  // when the browser/an extension had touched the DOM.
                  animation: paused ? "none" : `${barRun % 2 ? "progressBarB" : "progressBarA"} ${AUTO_MS}ms linear forwards`,
                  width: paused ? `${((active + 1) / TOTAL) * 100}%` : undefined,
                }}
              />
            </div>
            <p className="text-[15px] text-[#0A1F1C]/55">
              <span className="font-semibold text-[#373461]">{pillarsHighlight}</span> {pillarsText}
            </p>
          </div>

          {/* Prev / Next buttons */}
          <div className="flex items-center gap-3">
            <button
              onClick={prev}
              aria-label="Previous pillar"
              className="text-[#373461] flex h-11 w-11 items-center justify-center rounded-full border border-[#0A1F1C]/12 bg-white shadow-sm transition-all hover:border-[#373461]/30 hover:bg-[#373461] hover:text-white hover:shadow-md active:scale-95"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              onClick={next}
              aria-label="Next pillar"
              className="text-[#373461] flex h-11 w-11 items-center justify-center rounded-full border border-[#0A1F1C]/12 bg-white shadow-sm transition-all hover:border-[#373461]/30 hover:bg-[#373461] hover:text-white hover:shadow-md active:scale-95"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>

        {/* ── Track wrapper: fade mask on the right edge only ── */}
        <div className="relative">
          {/* Right fade */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 right-0 top-0 z-10 w-16 lg:w-24"
            style={{
              background: "linear-gradient(to left, #F7F5F0 0%, transparent 100%)",
            }}
          />

          {/* Scrollable track */}
          <div
            ref={trackRef}
            onScroll={onScroll}
            className="flex gap-5 overflow-x-auto pb-4"
            style={{
              scrollSnapType: "x mandatory",
              scrollbarWidth: "none",        /* Firefox */
              msOverflowStyle: "none",       /* IE/Edge */
              WebkitOverflowScrolling: "touch",
            }}
          >
            {/* Hide scrollbar in WebKit */}
            <style>{`.carousel-track::-webkit-scrollbar{display:none}`}</style>

            {REASONS.map((reason, i) => (
              <div
                key={reason.id}
                onClick={() => { setActive(i); scrollTo(i); }}
                style={{
                  minWidth: `${CARD_W}px`,
                  maxWidth: `${CARD_W}px`,
                  maxHeight: `${CARD_H}px`,
                  scrollSnapAlign: "start",
                  cursor: "pointer",
                }}
              >
                <ReasonCard reason={reason} isActive={i === active} linkLabel={reasonLinkLabel} linkHref={reasonLinkHref} />
              </div>
            ))}

            {/* Trailing spacer so last card centres nicely */}
            <div style={{ minWidth: "1px", flexShrink: 0 }} />
          </div>
        </div>

        {/* ── Dot indicators ── */}
        <div className="mt-6 flex items-center justify-center gap-2">
          {REASONS.map((_, i) => (
            <button
              key={i}
              onClick={() => { setActive(i); scrollTo(i); }}
              aria-label={`Go to pillar ${i + 1}`}
              className="transition-all duration-300"
              style={{
                height: "8px",
                width:  i === active ? "28px" : "8px",
                borderRadius: "999px",
                background: i === active ? "#373461" : "#0A1F1C",
                opacity: i === active ? 1 : 0.18,
              }}
            />
          ))}
        </div>

        
        <style>{`
          @keyframes progressBar {
            from { width: 0% }
            to   { width: 100% }
          }
          @keyframes progressBarA {
            from { width: 0% }
            to   { width: 100% }
          }
          @keyframes progressBarB {
            from { width: 0% }
            to   { width: 100% }
          }
        `}</style>
      </div>

      {/* ── Regulatory trust bar ── */}
      <div className="mx-auto max-w-7xl px-6 py-14 lg:px-10 lg:py-16">
        <motion.div {...revealUp} className="rounded-3xl bg-white px-8 py-10">
          <p className="mb-8 text-center text-xs font-semibold uppercase tracking-widest text-[#0A1F1C]/40">
            {trustLabel}
          </p>
          <div className="grid grid-cols-2 items-center justify-items-center gap-x-6 gap-y-6 sm:flex sm:flex-wrap sm:justify-center sm:gap-x-8 lg:gap-14">
            {TRUST_PARTNERS.map((p, i) => (
              <div
                key={p.abbr}
                className={`flex flex-col items-center gap-1.5 ${
                  TRUST_PARTNERS.length % 2 === 1 && i === TRUST_PARTNERS.length - 1
                    ? "col-span-2"
                    : ""
                } sm:col-span-1`}
              >
                {p.logo ? (
                  <img
                    src={p.logo}
                    alt={`${p.abbr} — ${p.sub}`}
                    className="h-9 w-auto object-contain opacity-40 grayscale transition-opacity hover:opacity-70 sm:h-10"
                    loading="lazy"
                    onError={(e) => {
                      // Falls back to the initials badge if the logo file
                      // hasn't been added yet at the path above.
                      e.currentTarget.style.display = "none";
                      e.currentTarget.nextSibling.style.display = "block";
                    }}
                  />
                ) : null}
                <span
                  className="font-serif text-xl font-bold tracking-tight text-[#0A1F1C]/30"
                  style={{ display: p.logo ? "none" : "block" }}
                >
                  {p.abbr}
                </span>
                <span className="text-center text-[10px] font-semibold uppercase tracking-wider text-[#0A1F1C]/25">
                  {p.sub}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <div className="h-px bg-linear-to-r from-transparent via-[#0A1F1C]/10 to-transparent" />
    </section>
  );
}