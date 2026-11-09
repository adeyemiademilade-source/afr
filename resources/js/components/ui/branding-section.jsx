import { localizeNairaText } from '@/lib/currency';
import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { router, usePage } from "@inertiajs/react";
import { route } from "@/lib/route";
import {
  Palette,
  Monitor,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Layers,
  Zap,
  Star,
  ChevronRight,
  Handshake,
} from "lucide-react";

/* ─── Scroll-reveal helper ─────────────────────────────────────────── */
const revealUp = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
};

/**
 * Formation — Business Branding Feature Section
 * Highlights: Logo Design · Website · Business Development Brochure
 * Dark bg (#0A1F1C) — alternates correctly after the cream WhyFormation section.
 */

/* ─── Logo animation data ───────────────────────────────────────────── */
const LOGO_VARIANTS = [
  { letter: "A", font: "serif",      bg: "#373461", text: "#FFFFFF", name: "Adaeze Foods Ltd"     },
  { letter: "U", font: "sans-serif", bg: "#D4A954", text: "#0A1F1C", name: "Umaru & Associates"   },
  { letter: "C", font: "serif",      bg: "#0A1F1C", text: "#D4A954", name: "Chukwu Capital Group"  },
  { letter: "F", font: "monospace",  bg: "#1A3A5C", text: "#FFFFFF", name: "Festus Digital Ltd"   },
  { letter: "B", font: "serif",      bg: "#7B2D8B", text: "#FFFFFF", name: "Balogun & Partners"    },
];

const PALETTE_ROWS = [
  ["#373461","#D4A954","#0A1F1C","#F7F5F0","#1A3A5C"],
  ["#7B2D8B","#C0392B","#E67E22","#2980B9","#27AE60"],
];

/* ─── Feature metadata ──────────────────────────────────────────────── */
const DEFAULT_LOGO_FEATURES = [
  "Bespoke wordmark & lettermark concepts",
  "3 initial concepts, unlimited refinements",
  "Full brand colour palette & typography guide",
  "Vector source files (AI, SVG, PDF, PNG)",
  "Social media & print-ready export kit",
];

const DEFAULT_WEBSITE_FEATURES = [
  "Mobile-first responsive design",
  "Up to 8 professionally designed pages",
  "Contact forms & WhatsApp integration",
  "Google Analytics & Search Console setup",
  "12 months of hosting included",
];

const DEFAULT_BROCHURE_FEATURES = [
  "Custom A4 / tri-fold brochure design",
  "CAC-compliant company profile layout",
  "Print-ready CMYK & digital RGB exports",
  "Editable template delivered in PowerPoint",
  "Matching letterhead & business card design",
];

/* ─── Logo animation panel ─────────────────────────────────────────── */
function LogoPanel({ previewLabel = "Logo concept preview" }) {
  const [idx, setIdx] = useState(0);
  const [fade, setFade] = useState(true);
  const variant = LOGO_VARIANTS[idx];

  useEffect(() => {
    const t = setInterval(() => {
      setFade(false);
      setTimeout(() => {
        setIdx((i) => (i + 1) % LOGO_VARIANTS.length);
        setFade(true);
      }, 350);
    }, 2600);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center gap-6 py-4">
      {/* Animated logo mark */}
      <div className="relative">
        {/* Outer glow ring */}
        <div
          className="absolute inset-0 rounded-full blur-xl transition-all duration-700"
          style={{ background: variant.bg, opacity: 0.35, transform: "scale(1.15)" }}
        />
        <div
          className="relative flex h-26 w-26 items-center justify-center rounded-full shadow-2xl transition-all duration-500"
          style={{
            background: variant.bg,
            opacity: fade ? 1 : 0,
            transform: fade ? "scale(1)" : "scale(0.92)",
          }}
        >
          <span
            className="select-none text-6xl font-bold leading-none"
            style={{ fontFamily: variant.font, color: variant.text }}
          >
            {variant.letter}
          </span>
        </div>
      </div>

      {/* Company name */}
      <div
        className="text-center transition-all duration-500"
        style={{ opacity: fade ? 1 : 0, transform: fade ? "translateY(0)" : "translateY(6px)" }}
      >
        <p className="text-sm font-semibold text-white/80">{variant.name}</p>
        <p className="mt-0.5 text-xs text-white/35">{previewLabel}</p>
      </div>

      {/* Colour palette swatches */}
      <div className="flex flex-col gap-2 w-full max-w-[200px]">
        {PALETTE_ROWS.map((row, ri) => (
          <div key={ri} className="flex gap-1.5">
            {row.map((c) => (
              <div
                key={c}
                className="h-6 flex-1 rounded-full shadow-inner transition-all duration-300 hover:scale-110"
                style={{ background: c }}
                title={c}
              />
            ))}
          </div>
        ))}
        <p className="mt-1 text-center text-[10px] font-medium uppercase tracking-wider text-white/25">
          Brand colour palette
        </p>
      </div>

      {/* Dot indicators */}
      <div className="flex gap-1.5">
        {LOGO_VARIANTS.map((_, i) => (
          <button
            key={i}
            onClick={() => { setFade(false); setTimeout(() => { setIdx(i); setFade(true); }, 300); }}
            className="rounded-full transition-all duration-300"
            style={{
              height: "6px",
              width: i === idx ? "20px" : "6px",
              background: i === idx ? "#D4A954" : "rgba(255,255,255,0.2)",
            }}
          />
        ))}
      </div>
    </div>
  );
}

/* ─── Browser mockup (website panel) ──────────────────────────────── */
function BrowserMockup({ url = "www.yourcompany.com.ng" }) {
  return (
    <div className="w-full overflow-hidden rounded-2xl border border-white/10 shadow-2xl shadow-black/40">
      {/* Browser chrome */}
      <div className="flex items-center gap-3 border-b border-white/10 bg-[#1d1c39] px-4 py-3">
        <div className="flex gap-1.5">
          <div className="h-3 w-3 rounded-full bg-[#FF5F57]" />
          <div className="h-3 w-3 rounded-full bg-[#FEBC2E]" />
          <div className="h-3 w-3 rounded-full bg-[#28C840]" />
        </div>
        <div className="flex flex-1 items-center gap-2 rounded-md bg-white/8 px-3 py-1">
          <div className="h-2 w-2 rounded-full bg-[#0b436e]" />
          <span className="text-[11px] text-white/40">{url}</span>
        </div>
      </div>

      {/* Simulated website content */}
      <div className="bg-[#F7F5F0]">
        {/* Fake nav */}
        <div className="flex items-center justify-between border-b border-[#0A1F1C]/8 bg-white px-5 py-3">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-lg bg-[#0b416e]" />
            <div className="h-3 w-20 rounded-full bg-[#0A1F1C]/20" />
          </div>
          <div className="hidden items-center gap-4 sm:flex">
            {[60,48,56,44].map((w,i) => (
              <div key={i} className="h-2 rounded-full bg-[#0A1F1C]/15" style={{ width: w }} />
            ))}
            <div className="h-7 w-20 rounded-full bg-[#373461]" />
          </div>
        </div>

        {/* Fake hero */}
        <div className="flex items-center gap-4 bg-[#1e1f39] px-5 py-6">
          <div className="flex-1">
            <div className="h-3 w-3/4 rounded-full bg-white/30 mb-2" />
            <div className="h-3 w-1/2 rounded-full bg-white/20 mb-4" />
            <div className="h-2 w-full rounded-full bg-white/10 mb-1.5" />
            <div className="h-2 w-5/6 rounded-full bg-white/10 mb-5" />
            <div className="h-8 w-28 rounded-full bg-[#5465d4]" />
          </div>
          <div className="hidden h-24 w-28 shrink-0 overflow-hidden rounded-xl sm:block">
            <div className="h-full w-full bg-linear-to-br from-[#0b396e] to-[#f6f4f1] opacity-60" />
          </div>
        </div>

        {/* Fake cards row */}
        <div className="grid grid-cols-3 gap-3 px-5 py-5">
          {["#373461","#D4A954","#1A3A5C"].map((c, i) => (
            <div key={i} className="rounded-xl bg-white p-3 shadow-sm">
              <div className="mb-2 h-6 w-6 rounded-lg" style={{ background: c + "22" }}>
                <div className="m-1 h-4 w-4 rounded" style={{ background: c }} />
              </div>
              <div className="h-2 w-3/4 rounded-full bg-[#0A1F1C]/20 mb-1" />
              <div className="h-1.5 w-full rounded-full bg-[#0A1F1C]/10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── Brochure mockup ──────────────────────────────────────────────── */
function BrochureMockup() {
  return (
    <div className="relative flex items-end justify-center gap-3 py-2">
      {/* Back page (slightly rotated) */}
      <div
        className="absolute bottom-2 left-1/2 h-48 w-36 origin-bottom-left overflow-hidden rounded-lg border border-white/10 shadow-xl"
        style={{ transform: "translateX(-55%) rotate(-6deg)" }}
      >
        <div className="h-full w-full bg-[#022a67] p-4">
          <div className="mb-3 h-3 w-16 rounded-full bg-white/40" />
          <div className="space-y-1.5">
            {[80,70,90,60,75].map((w,i) => (
              <div key={i} className="h-1.5 rounded-full bg-white/20" style={{ width: `${w}%` }} />
            ))}
          </div>
          <div className="mt-5 h-16 w-full rounded-lg bg-white/10" />
        </div>
      </div>

      {/* Inner spread */}
      <div
        className="absolute bottom-2 left-1/2 h-48 w-36 origin-bottom-right overflow-hidden rounded-lg border border-white/10 shadow-xl"
        style={{ transform: "translateX(-45%) rotate(4deg)" }}
      >
        <div className="h-full w-full bg-[#F7F5F0] p-4">
          <div className="mb-2 h-2 w-20 rounded-full bg-[#0A1F1C]/30" />
          <div className="mb-3 h-1.5 w-14 rounded-full bg-[#0A1F1C]/15" />
          <div className="space-y-1">
            {[100,85,95,70,80,90].map((w,i) => (
              <div key={i} className="h-1.5 rounded-full bg-[#0A1F1C]/15" style={{ width: `${w}%` }} />
            ))}
          </div>
          <div className="mt-3 flex gap-1.5">
            <div className="h-10 w-10 rounded-lg bg-[#0b226e]/20" />
            <div className="h-10 flex-1 rounded-lg bg-[#54b2d4]/20" />
          </div>
        </div>
      </div>

      {/* Front cover — main focus */}
      <div className="relative z-10 h-52 w-40 overflow-hidden rounded-xl border border-white/15 shadow-2xl shadow-black/50">
        {/* Cover gradient */}
        <div className="h-full w-full bg-linear-to-br from-[#0b576e] via-[#100a2d] to-[#0a161f] p-5">
          {/* Logo mark */}
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#549ad4]">
            <span className="font-serif text-xl font-bold text-[#0A1F1C]">F</span>
          </div>
          <div className="mb-1 h-2.5 w-28 rounded-full bg-white/60" />
          <div className="mb-4 h-2 w-20 rounded-full bg-white/30" />

          {/* Abstract shape */}
          <div className="mt-2 h-16 w-full overflow-hidden rounded-lg bg-white/5">
            <svg viewBox="0 0 120 60" className="h-full w-full opacity-30">
              <ellipse cx="80" cy="30" rx="50" ry="30" fill="#fff" />
              <ellipse cx="30" cy="40" rx="30" ry="20" fill="#373461" />
            </svg>
          </div>

          <div className="mt-3 h-1.5 w-16 rounded-full bg-[#5490d4]/60" />
          <div className="mt-1 h-1 w-12 rounded-full bg-white/20" />
        </div>

        {/* Spine fold line */}
        <div className="absolute bottom-0 left-0 top-0 w-px bg-white/10" />

        {/* Page curl shadow */}
        <div
          className="pointer-events-none absolute bottom-0 right-0 h-10 w-10"
          style={{
            background: "linear-gradient(135deg, transparent 50%, rgba(0,0,0,0.35) 100%)",
            borderRadius: "0 0 12px 0",
          }}
        />
      </div>
    </div>
  );
}

/* ─── Feature list ─────────────────────────────────────────────────── */
function FeatureList({ items, accentColor = "#D4A954" }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-[14px] text-white/70">
          <CheckCircle2
            size={16}
            className="mt-0.5 shrink-0"
            style={{ color: accentColor }}
          />
          {item}
        </li>
      ))}
    </ul>
  );
}

/* ─── Section badge ────────────────────────────────────────────────── */
function ServiceBadge({ icon: Icon, label, color }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide"
      style={{ background: color + "22", color }}
    >
      <Icon size={12} />
      {label}
    </span>
  );
}

/* ─── Main export ───────────────────────────────────────────────────── */
const DEFAULT_CARDS = [
  {
    badge: "Logo Design",
    title: "Bespoke Logo & Visual Identity",
    body: "Every enduring enterprise begins with a mark that communicates authority, trust, and sector relevance at a glance. Our creative directors craft identity systems rooted in your business narrative — not generic templates.",
    previewLabel: "Logo concept preview",
    priceLabel: "Starting from",
    price: "₦85,000",
    ctaLabel: "Get started",
  },
  {
    badge: "Website Design",
    title: "Professional Business Website",
    body: "In an economy where digital credibility precedes every business conversation, your website is your most persuasive commercial instrument. We design and develop conversion-oriented sites that reflect the full weight of your professional standing.",
    browserUrl: "www.yourcompany.com.ng",
    priceLabel: "Starting from",
    price: "₦180,000",
    ctaLabel: "Learn more",
  },
  {
    badge: "Business Brochure",
    title: "Business Development Brochure",
    body: "When entering boardrooms, tendering for contracts, or approaching institutional partners, your collateral speaks before you do. Our business development brochures are designed to command attention, convey competence, and convert prospects into retained clients.",
    priceLabel: "Starting from",
    price: "₦55,000",
    ctaLabel: "Learn more",
  },
];

const DEFAULT_BUNDLE = {
  title: "Complete Brand Launch Bundle",
  body: "Logo + Website + Brochure — everything your newly registered company needs to operate with full commercial credibility from day one.",
  chips: ["3 services, 1 team", "10-day delivery", "Save up to 30%"],
  wasPrice: "₦320,000",
  price: "₦225,000",
  ctaLabel: "Get the full bundle",
};

const BUNDLE_CHIP_ICONS = [Layers, Zap, Star];

export default function BrandingSection({ content = {} }) {
  // Cards are matched by position (logo, website, brochure); any field an
  // admin clears falls back to the original copy.
  const CARDS = DEFAULT_CARDS.map((d, i) => ({ ...d, ...Object.fromEntries(Object.entries(content.cards?.[i] ?? {}).filter(([, v]) => v !== "" && v != null)) }));
  const BUNDLE = { ...DEFAULT_BUNDLE, ...Object.fromEntries(Object.entries(content.bundle ?? {}).filter(([, v]) => v !== "" && v != null && !(Array.isArray(v) && v.length === 0))) };
  const overlayTitle = content.overlayTitle ?? "Brand & Identity";
  const heading = content.heading ?? "Your company is registered. Now make it unforgettable.";
  const subtitle = content.subtitle ?? "A legally constituted enterprise demands a brand presence worthy of its ambitions. Formation's creative studio delivers end-to-end identity systems — from the first mark on paper to a live digital presence.";
  const LOGO_FEATURES = content.logoFeatures?.length ? content.logoFeatures : DEFAULT_LOGO_FEATURES;
  const WEBSITE_FEATURES = content.websiteFeatures?.length ? content.websiteFeatures : DEFAULT_WEBSITE_FEATURES;
  const BROCHURE_FEATURES = content.brochureFeatures?.length ? content.brochureFeatures : DEFAULT_BROCHURE_FEATURES;

  // "Get the full bundle" goes to the Brand Identity Kit package's
  // own detail page (PKG-004 — see PackageSeeder); the plain "Get
  // started" button goes to the /services listing.
  const { props: pageProps } = usePage();

  function openBundleOrder() {
    const brandingPackage = (pageProps?.packages || []).find((p) => p.reference === "PKG-004");
    router.visit(brandingPackage?.slug ? "/packages/" + brandingPackage.slug : "/packages");
  }

  return (
    <>
    <section className="relative overflow-hidden bg-white font-sans antialiased">

      {/* Decorative background elements */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-[600px] w-[600px] opacity-[0.04]"
        style={{
          background:
            "radial-gradient(circle at 70% 30%, #D4A954 0%, transparent 60%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 h-[400px] w-[400px] opacity-[0.04]"
        style={{
          background: "radial-gradient(circle at 30% 70%, #373461 0%, transparent 60%)",
        }}
      />
      {/* Subtle grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.025]"
        style={{
          backgroundImage:
            "linear-gradient(#D4A954 1px, transparent 1px), linear-gradient(90deg, #D4A954 1px, transparent 1px)",
          backgroundSize: "64px 64px",
        }}
      /> 

      <div className="relative z-10 mx-auto max-w-7xl px-6 py-20 lg:px-10 lg:py-28">

        {/* ── Section header ── */}
        <div className="mx-auto">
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
              {overlayTitle}
            </h1>
          </div>
          <div>
            <h2 className="font-serif text-[1.6rem] font-bold sm:font-normal mb-4 text-center md:text-start leading-[1.15] tracking-tight text-[#0A1F1C] sm:text-4xl lg:text-[3rem]">
              {heading}
            </h2>
            <div className="flex flex-col justify-center gap-5">
              <p className="text-[15px] leading-[1.7] sm:text-[16px] sm:leading-[1.8] text-[#0A1F1C]/70 text-center md:text-start">{subtitle}</p>
            </div>
          </div>
        </motion.div>
        </div>

        {/* ══════════════════════════════════════════════════════════
            BENTO GRID — 3 feature panels
            Layout: [Logo tall | Website wide] top row
                    [Brochure wide         ] bottom row (reversed weight)
        ══════════════════════════════════════════════════════════ */}
        <div className="mt-16 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:grid-rows-[auto_auto]">

          {/* ── 01 · Logo Design ── tall card, col-span 4 ── */}
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/8 bg-[#373461] lg:col-span-4 lg:row-span-2">
            {/* Hover glow */}
            
            <div className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              style={{ boxShadow: "inset 0 0 60px 0 rgba(11,110,79,0.12)" }} />

            <div className="flex flex-1 flex-col p-8">
              {/* Badge + number */}
              <div className="flex items-center justify-between">
                <ServiceBadge icon={Palette} label={CARDS[0].badge} color="#fff" />
                <span className="font-serif text-4xl font-bold text-white/5 sm:text-5xl select-none">01</span>
              </div>

              <h3 className="mt-4 font-serif text-xl font-semibold leading-snug sm:mt-5 sm:text-2xl text-white">
                {CARDS[0].title}
              </h3>
              <p className="mt-3 text-[14px] leading-relaxed text-white/55">
                {CARDS[0].body}
              </p>

              {/* Animated logo preview */}
              <div className="my-6 flex-1 rounded-2xl border border-white/8 bg-white/3 px-4 py-4">
                <LogoPanel previewLabel={CARDS[0].previewLabel} />
              </div>

              <FeatureList items={LOGO_FEATURES} accentColor="#fff" />

              {/* Pricing teaser + CTA */}
              <div className="mt-6 flex items-center justify-between border-t border-white/8 pt-5">
                <div>
                  <p className="text-xs text-white/35 uppercase tracking-wide">{CARDS[0].priceLabel}</p>
                  <p className="font-serif text-2xl font-semibold text-white">{localizeNairaText(CARDS[0].price)}</p>
                </div>
                <button type="button" onClick={() => router.visit("/services")} className="group/btn flex items-center gap-2 group rounded-full border border-white/15 bg-transparent px-5 py-2.5 text-[13px] font-semibold text-white/70 transition-all hover:border-white/30 hover:bg-white/8 hover:text-white">
                  {CARDS[0].ctaLabel}
                  <ArrowRight size={14} className="transition-transform group-hover/btn:translate-x-0.5" />
                </button>
              </div>
            </div>
          </motion.div>

          {/* ── 02 · Website ── wide card, col-span 8, row 1 ── */}
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.4, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/8 bg-[#373461] lg:col-span-8">
            <div className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              style={{ boxShadow: "inset 0 0 60px 0 rgba(209,169,84,0.08)" }} />

            <div className="grid grid-cols-1 gap-6 p-8 md:grid-cols-2">
              {/* Left: copy */}
              <div className="flex flex-col">
                <div className="flex items-center justify-between">
                  <ServiceBadge icon={Monitor} label={CARDS[1].badge} color="#fff" />
                  <span className="font-serif text-4xl font-bold text-white/5 sm:text-5xl select-none">02</span>
                </div>

                <h3 className="mt-4 font-serif text-xl font-semibold leading-snug sm:mt-5 sm:text-2xl text-white">
                  {CARDS[1].title}
                </h3>
                <p className="mt-3 flex-1 text-[14px] leading-relaxed text-white/55">
                  {CARDS[1].body}
                </p>

                <div className="mt-5">
                  <FeatureList items={WEBSITE_FEATURES} accentColor="#fff" />
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-white/8 pt-5">
                  <div>
                    <p className="text-xs text-white/35 uppercase tracking-wide">{CARDS[1].priceLabel}</p>
                    <p className="font-serif text-2xl font-semibold text-white">{localizeNairaText(CARDS[1].price)}</p>
                  </div>
                  <a href={route("services")} className="group/btn flex items-center gap-2 group rounded-full border border-white/15 bg-transparent px-5 py-2.5 text-[13px] font-semibold text-white/70 transition-all hover:border-white/30 hover:bg-white/8 hover:text-white">
                    {CARDS[1].ctaLabel}
                    <ChevronRight size={14} className="transition-transform group-hover/btn:translate-x-0.5" />
                  </a>
                </div>
              </div>

              {/* Right: browser mockup */}
              <div className="flex items-center justify-center">
                <div className="w-full max-w-sm">
                  <BrowserMockup url={CARDS[1].browserUrl} />
                </div>
              </div>
            </div>
          </motion.div>

          {/* ── 03 · Brochure ── wide card, col-span 8, row 2 ── */}
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.4, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/8 bg-[#373461] lg:col-span-8">
            <div className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              style={{ boxShadow: "inset 0 0 60px 0 rgba(26,58,92,0.2)" }} />

            <div className="grid grid-cols-1 gap-6 p-8 md:grid-cols-2">
              {/* Left: brochure mockup */}
              <div className="flex items-center justify-center py-6">
                <div className="relative w-full max-w-xs">
                  <BrochureMockup />
                </div>
              </div>

              {/* Right: copy */}
              <div className="flex flex-col">
                <div className="flex items-center justify-between">
                  <ServiceBadge icon={BookOpen} label={CARDS[2].badge} color="#fff" />
                  <span className="font-serif text-4xl font-bold text-white/5 sm:text-5xl select-none">03</span>
                </div>

                <h3 className="mt-4 font-serif text-xl font-semibold leading-snug sm:mt-5 sm:text-2xl text-white">
                  {CARDS[2].title}
                </h3>
                <p className="mt-3 flex-1 text-[14px] leading-relaxed text-white/55">
                  {CARDS[2].body}
                </p>

                <div className="mt-5">
                  <FeatureList items={BROCHURE_FEATURES} accentColor="#fff" />
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-white/8 pt-5">
                  <div>
                    <p className="text-xs text-white/35 uppercase tracking-wide">{CARDS[2].priceLabel}</p>
                    <p className="font-serif text-2xl font-semibold text-white">{localizeNairaText(CARDS[2].price)}</p>
                  </div>
                  <a href={route("services")} className="group/btn flex items-center gap-2 rounded-full border border-white/15 bg-transparent px-5 py-2.5 text-[13px] font-semibold text-white/70 transition-all hover:border-white/30 hover:bg-white/8 hover:text-white">
                    {CARDS[2].ctaLabel}
                    <ChevronRight size={14} className="transition-transform group-hover/btn:translate-x-0.5" />
                  </a>
                </div>
              </div>
            </div>
          </motion.div>

        </div>{/* end bento grid */}

        {/* ── Bundle CTA strip ── */}
        <motion.div {...revealUp} className="mt-8 overflow-hidden rounded-3xl border border-white/20 bg-linear-to-r from-[#373461] via-[#373460] to-[#373461] p-8 md:p-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15">
                <Handshake size={22} className="text-white" />
              </span>
              <div>
                <p className="font-serif text-xl font-semibold text-white">
                  {BUNDLE.title}
                </p>
                <p className="mt-1 text-[14px] text-white/55">
                  {BUNDLE.body}
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {BUNDLE.chips.map((text, ci) => {
                    const Icon = BUNDLE_CHIP_ICONS[ci % BUNDLE_CHIP_ICONS.length];
                    return (
                    <span key={ci} className="flex items-center gap-1.5 text-[12px] font-medium text-white/50">
                      <Icon size={12} className="text-white" />
                      {text}
                    </span>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
              <div className="text-right">
                <p className="text-xs text-white/35 line-through">{localizeNairaText(BUNDLE.wasPrice)}</p>
                <p className="font-serif text-3xl font-semibold text-white">{localizeNairaText(BUNDLE.price)}</p>
              </div>
              <button type="button" onClick={openBundleOrder} className="flex items-center gap-2 rounded-full bg-blue-500 px-5 py-3 text-sm font-semibold text-white shadow-lg sm:px-6 sm:py-3.5 sm:text-[15px] shadow-blue-500/30 transition-all hover:bg-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/20">
                {BUNDLE.ctaLabel}
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </motion.div>

      </div>

      <div className="h-px bg-linear-to-r from-transparent via-white/10 to-transparent" />
    </section>

    </>
  );
}