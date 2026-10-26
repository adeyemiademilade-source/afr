import React, { useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { router, usePage } from "@inertiajs/react";
import {
  Check, X, Star, ChevronDown, ArrowRight, Phone, HelpCircle, Clock,
} from "lucide-react";
import BookCallModal from "@/components/ui/book-call-modal";
import {
  accentForIndex,
  iconForFeature,
  billingCycleLabel,
  ctaForPackage,
  formatNaira,
  buildComparisonGroups,
  packageServiceLabels,
} from "@/lib/package-display";

/* ─── Scroll-reveal helper ─────────────────────────────────────────── */
const revealUp = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
};

/**
 * Formation — Homepage Pricing Teaser
 * Renders the same live `packages` (with services/serviceType eager
 * loaded) that packages.tsx uses. If the host page doesn't pass
 * `packages`/`services` as explicit props, this falls back to reading
 * them from Inertia's shared page props — see HandleInertiaRequests.
 */

const FAQS = [
  {
    q: "Can I upgrade my package after registering?",
    a: "Yes — you can upgrade at any time. Your existing registration remains valid, and our team handles the additional filings required to move to a higher package. The upgrade fee is just the difference between packages.",
  },
  {
    q: "Are the prices listed one-time fees or recurring?",
    a: "It depends on the package's billing cycle, shown on each card — most formation packages are one-time, while address and digital marketing packages are typically billed monthly or annually.",
  },
  {
    q: "Is there a setup fee or hidden charges?",
    a: "None. The prices listed are all-inclusive of statutory fees, our professional service fee, and document courier costs. You will never receive an unexpected invoice from Formation.",
  },
  {
    q: "Does Formation handle rejections or additional queries?",
    a: "All packages include resubmission handling at no additional charge. Our agents monitor every filing status in real time and respond to queries within 24 hours.",
  },
];

function fmt(n) {
  return formatNaira(n);
}

function CellIcon({ value }) {
  if (value) return <Check size={17} strokeWidth={2.5} className="text-[#373461]" />;
  return <X size={16} strokeWidth={2} className="text-[#0A1F1C]/20" />;
}

function FAQItem({ faq, index }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-[#0A1F1C]/8 last:border-0">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-start justify-between gap-4 py-5 text-left">
        <span className="text-[15px] font-semibold text-[#0A1F1C]">
          <span className="mr-3 font-serif text-[#373461]">{String(index + 1).padStart(2, "0")}.</span>
          {faq.q}
        </span>
        <ChevronDown size={18} className="mt-0.5 shrink-0 text-[#0A1F1C]/40 transition-transform duration-300" style={{ transform: open ? "rotate(180deg)" : "rotate(0deg)" }} />
      </button>
      <div className="overflow-hidden transition-all duration-300" style={{ maxHeight: open ? "300px" : "0px", opacity: open ? 1 : 0 }}>
        <p className="pb-5 pl-8 text-[15px] leading-relaxed text-[#0A1F1C]/65">{faq.a}</p>
      </div>
    </div>
  );
}

function PackageCard({ pkg, index, onGetStarted }) {
  const isFeatured = pkg.is_featured;
  const color = accentForIndex(index);

  return (
    <motion.div
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, delay: (index % 3) * 0.1, ease: [0.22, 1, 0.36, 1] }}
      className="relative flex flex-col overflow-hidden rounded-3xl transition-all duration-300 hover:-translate-y-1"
      style={{
        background: isFeatured ? "#373461" : "#FFFFFF",
        border: isFeatured ? "none" : "1px solid rgba(10,31,28,0.09)",
        boxShadow: isFeatured ? "0 24px 64px rgba(10,31,28,0.35)" : "0 4px 24px rgba(10,31,28,0.06)",
      }}
    >
      <div className="relative h-44 overflow-hidden">
        {pkg.photo_url ? (
          <img src={pkg.photo_url} alt={pkg.name} className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full" style={{ background: `linear-gradient(135deg, ${color} 0%, #111025 100%)` }} />
        )}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: isFeatured
              ? "linear-gradient(to top, #373461 0%, rgba(10,31,28,0.3) 60%, transparent 100%)"
              : `linear-gradient(to top, ${color}CC 0%, transparent 60%)`,
          }}
        />
        <span className="absolute bottom-4 left-5 font-serif text-5xl font-bold leading-none select-none" style={{ color: "rgba(255,255,255,0.12)" }}>
          {String(index + 1).padStart(2, "0")}
        </span>
        {isFeatured && (
          <span className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-[#D4A954] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#373461]">
            <Star size={10} className="fill-current" /> Most popular
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-7">
        <div className="mb-5">
          <p className="text-[11px] font-bold uppercase tracking-widest mb-1" style={{ color: isFeatured ? "#999999" : color + "99" }}>
            Package {String(index + 1).padStart(2, "0")}
          </p>
          <h3 className="font-serif text-xl font-semibold leading-tight sm:text-2xl" style={{ color: isFeatured ? "#ffffff" : "#373461" }}>
            {pkg.name}
          </h3>
          {pkg.tagline && (
            <p className="mt-0.5 text-[14px] italic" style={{ color: isFeatured ? "rgba(255,255,255,0.50)" : "rgba(10,31,28,0.50)" }}>
              {pkg.tagline}
            </p>
          )}
        </div>

        <div className="mb-2 flex items-end gap-2">
          <span className="font-serif text-3xl font-bold leading-none sm:text-4xl" style={{ color: isFeatured ? "#ffffff" : "#373461" }}>
            {fmt(pkg.price)}
          </span>
          <p className="mb-1 text-[11px]" style={{ color: isFeatured ? "rgba(255,255,255,0.35)" : "rgba(10,31,28,0.35)" }}>
            {billingCycleLabel(pkg.billing_cycle)}
          </p>
        </div>

        {pkg.savings_amount > 0 && (
          <p className="mb-4 text-[12.5px] font-semibold" style={{ color: isFeatured ? "#D4A954" : "#373461" }}>
            Save {fmt(pkg.savings_amount)} ({pkg.savings_percent}%)
          </p>
        )}

        {pkg.turnaround_estimate && (
          <div className="mb-5 flex items-center gap-2 rounded-xl px-3.5 py-2" style={{ background: color + (isFeatured ? "22" : "10") }}>
            <Clock size={13} style={{ color }} />
            <span className="text-[12px] font-semibold" style={{ color }}>Est. turnaround: {pkg.turnaround_estimate}</span>
          </div>
        )}

        <div className="mb-6 flex-1">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: isFeatured ? "rgba(255,255,255,0.30)" : "rgba(10,31,28,0.30)" }}>
            What's included
          </p>
          <ul className="space-y-2.5">
            {packageServiceLabels(pkg).slice(0, 6).map((label) => {
              const Icon = iconForFeature(label);
              return (
                <li key={label} className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg" style={{ background: color + (isFeatured ? "25" : "12") }}>
                    <Icon size={13} style={{ color: isFeatured ? "#ffffff" : color }} />
                  </span>
                  <span className="text-[13px] leading-snug" style={{ color: isFeatured ? "rgba(255,255,255,0.75)" : "rgba(10,31,28,0.70)" }}>
                    {label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <button
          onClick={() => onGetStarted(pkg)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-[15px] font-semibold transition-all hover:opacity-90 active:scale-[0.98] cursor-pointer"
          style={isFeatured ? { background: "transparent", color: "#ffffff", border: "1px solid #ffffff" } : { background: color, color: "#ffffff" }}
        >
          {ctaForPackage(pkg)}
          <ArrowRight size={15} />
        </button>
      </div>
    </motion.div>
  );
}

export default function PricingSection({ packages: packagesProp, services: servicesProp, content = {} }) {
  const pageProps = usePage().props;
  const packages = packagesProp ?? pageProps.packages ?? [];
  const services = servicesProp ?? pageProps.services ?? [];

  // Surrounding copy is admin-editable (Website pages > Home > "pricing");
  // the plan cards themselves stay live from Packages / Services.
  const label = content.label ?? "Pricing & Plans";
  const headingLead = content.headingLead ?? "Simple, all-inclusive plans.";
  const headingEmphasis = content.headingEmphasis ?? "No hidden charges.";
  const subheading =
    content.subheading ??
    "All statutory fees, professional service charges, and document delivery costs are included. What you see is exactly what you pay.";
  const faqLabel = content.faqLabel ?? "Frequently asked questions";
  const faqs = content.faqs?.length ? content.faqs : FAQS;
  const ctaEyebrow = content.ctaEyebrow ?? "Not sure which plan is right for you?";
  const ctaHeading = content.ctaHeading ?? "Speak with a Formation advisor — free, no obligation.";
  const ctaBody =
    content.ctaBody ??
    "Our corporate services team will assess your business structure, sector, and growth stage and recommend the most cost-effective path to full legal and commercial readiness.";
  const ctaPrimaryLabel = content.ctaPrimaryLabel ?? "Book a free 15-min call";
  const ctaSecondaryLabel = content.ctaSecondaryLabel ?? "See full documentation";
  const ctaSecondaryHref = content.ctaSecondaryHref ?? "/faqs";

  const [openGroups, setOpenGroups] = useState({});
  const [showComparison, setShowComparison] = useState(false);
  const comparisonRef = useRef(null);

  const [bookCallOpen, setBookCallOpen] = useState(false);

  // "Get started" on a card goes to that package's own detail page.
  function startPackageOrder(pkg) {
    router.visit(pkg.slug ? "/packages/" + pkg.slug : "/packages");
  }

  // Homepage teaser only shows up to 3 cards — full catalog lives on /packages.
  const featuredPackages = useMemo(() => {
    const sorted = [...packages].sort((a, b) => (b.is_featured === a.is_featured ? 0 : b.is_featured ? 1 : -1));
    return sorted.slice(0, 3);
  }, [packages]);

  const compareGroups = useMemo(() => buildComparisonGroups(featuredPackages), [featuredPackages]);
  const totalFeatures = compareGroups.reduce((a, g) => a + g.rows.length, 0);

  function toggleGroup(heading) {
    setOpenGroups((prev) => ({ ...prev, [heading]: !prev[heading] }));
  }

  if (packages.length === 0) {
    return null;
  }

  return (
    <section className="bg-gray-100 font-sans antialiased">
      <div className="h-px bg-linear-to-r from-transparent via-[#0A1F1C]/10 to-transparent" />

      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-10 lg:py-28">
        {/* ════════════════════════════
            SECTION HEADER
        ════════════════════════════ */}
        <motion.div {...revealUp} className="flex flex-col md:flex-row gap-6 md:gap-10 w-full mx-auto mb-2">
          <div className="relative bg-[#373461] flex flex-col overflow-hidden w-full md:w-auto md:max-w-xs md:shrink-0 rounded-3xl shadow-sm shadow-[#373461]/25">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-10"
              style={{ background: "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)" }}
            />
            <h1 className="text-xl sm:text-2xl relative block py-5 px-5 sm:py-10 sm:px-7 font-semibold tracking-tight text-center md:text-start text-white">
              {label}
            </h1>
          </div>
          <div>
            <h2 className="font-serif text-[1.6rem] font-bold sm:font-normal leading-[1.15] tracking-tight text-[#0A1F1C] sm:text-4xl lg:text-5xl">
              {headingLead} <span className="italic">{headingEmphasis}</span>
            </h2>
            <p className="mx-auto mt-3 text-[15px] leading-relaxed sm:mt-4 sm:text-[16px] text-[#0A1F1C]/60">
              {subheading}
            </p>
          </div>
        </motion.div>

        {/* ════════════════════════════
            PLAN CARDS
        ════════════════════════════ */}
        <section className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
            {featuredPackages.map((pkg, i) => (
              <PackageCard key={pkg.id} pkg={pkg} index={i} onGetStarted={startPackageOrder} />
            ))}
          </div>
        </section>

        {/* ════════════════════════════
            FEATURE COMPARISON TABLE — built from real package services
        ════════════════════════════ */}
        {/* <motion.div {...revealUp} className="mt-20">
          <div className="flex flex-col items-center gap-3">
            <button
              onClick={() => setShowComparison((v) => !v)}
              className="group flex items-center gap-3 rounded-full border border-[#0A1F1C]/12 bg-white px-7 py-3.5 shadow-sm transition-all duration-200 hover:border-[#373461]/30 hover:shadow-md active:scale-95"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#373461]/8 transition-colors group-hover:bg-[#373461]/15">
                <ChevronDown size={15} className="text-[#373461] transition-transform duration-300" style={{ transform: showComparison ? "rotate(180deg)" : "rotate(0deg)" }} />
              </span>
              <span className="text-[15px] font-semibold text-[#0A1F1C]">{showComparison ? "Hide" : "See"} full feature comparison</span>
              <span className="rounded-full bg-[#373461]/8 px-2.5 py-0.5 text-[11px] font-bold text-[#373461]">{totalFeatures} features</span>
            </button>
            {!showComparison && (
              <p className="text-[13px] text-[#0A1F1C]/35">Compare every included service across these packages side by side.</p>
            )}
          </div>

          <div
            ref={comparisonRef}
            style={{ display: "grid", gridTemplateRows: showComparison ? "1fr" : "0fr", transition: "grid-template-rows 0.45s cubic-bezier(0.4, 0, 0.2, 1)" }}
          >
            <div style={{ overflow: "hidden" }}>
              <div className="mb-2 mt-10 text-center">
                <h3 className="font-serif text-2xl font-semibold text-[#0A1F1C]">Full feature comparison</h3>
                <p className="mt-2 text-[14px] text-[#0A1F1C]/50">Every included service, categorised and compared.</p>
              </div>

              <div className="mt-6 overflow-x-auto rounded-3xl border border-[#0A1F1C]/8 bg-white shadow-sm">
                <div className="min-w-[560px]">
                <div
                  className="sticky top-0 z-20 grid border-b border-[#0A1F1C]/8 bg-white/95 backdrop-blur-sm"
                  style={{ gridTemplateColumns: `1fr repeat(${featuredPackages.length}, minmax(0, 1fr))` }}
                >
                  <div className="p-5" />
                  {featuredPackages.map((pkg, i) => (
                    <div
                      key={pkg.id}
                      className="flex flex-col items-center justify-center border-l border-[#0A1F1C]/6 p-4 text-center"
                      style={{ background: pkg.is_featured ? "#37346108" : "transparent" }}
                    >
                      <p className="font-serif text-base font-semibold text-[#0A1F1C]">{pkg.name}</p>
                      <p className="mt-0.5 font-semibold text-[#373461]">{fmt(pkg.price)}</p>
                      {pkg.is_featured && (
                        <span className="mt-1.5 rounded-full bg-[#373461] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                          Popular
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {compareGroups.map((group, gi) => {
                  const isOpen = openGroups[group.heading] ?? true;
                  return (
                    <div key={group.heading} className={gi > 0 ? "border-t border-[#0A1F1C]/6" : ""}>
                      <button
                        onClick={() => toggleGroup(group.heading)}
                        className="flex w-full items-center gap-3 border-b border-[#0A1F1C]/6 bg-[#F7F5F0] px-5 py-3.5 text-left transition-colors hover:bg-[#F0EDE8]"
                      >
                        <span className="flex-1 text-[13px] font-bold uppercase tracking-wider text-[#0A1F1C]/70">{group.heading}</span>
                        <ChevronDown size={15} className="text-[#0A1F1C]/30 transition-transform duration-200" style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0)" }} />
                      </button>

                      {isOpen &&
                        group.rows.map((row, ri) => (
                          <div
                            key={row.label}
                            className="grid border-b border-[#0A1F1C]/4 last:border-0"
                            style={{ gridTemplateColumns: `1fr repeat(${featuredPackages.length}, minmax(0, 1fr))`, background: ri % 2 === 0 ? "#FFFFFF" : "#FAFAF8" }}
                          >
                            <div className="flex items-center gap-2 px-5 py-3.5">
                              <span className="text-[13px] text-[#0A1F1C]/75">{row.label}</span>
                            </div>
                            {featuredPackages.map((pkg, ci) => (
                              <div
                                key={pkg.id}
                                className="flex items-center justify-center border-l border-[#0A1F1C]/5 px-3 py-3.5"
                                style={{ background: pkg.is_featured ? (ri % 2 === 0 ? "rgba(11,110,79,0.035)" : "rgba(11,110,79,0.055)") : "transparent" }}
                              >
                                <CellIcon value={row.values[ci]} />
                              </div>
                            ))}
                          </div>
                        ))}
                    </div>
                  );
                })}

                <div className="grid border-t border-[#0A1F1C]/8 bg-[#F7F5F0]" style={{ gridTemplateColumns: `1fr repeat(${featuredPackages.length}, minmax(0, 1fr))` }}>
                  <div className="flex items-center px-5 py-5">
                    <a href="/packages#comparison" className="text-[13px] font-semibold text-[#0A1F1C]/50">
                      All packages include free lifetime support
                    </a>
                  </div>
                  {featuredPackages.map((pkg) => (
                    <div key={pkg.id} className="flex items-center justify-center border-l border-[#0A1F1C]/6 p-4" />
                  ))}
                </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div> */}

        {/* ════════════════════════════
            FAQ ACCORDION — static marketing copy
        ════════════════════════════ */}
        <motion.div {...revealUp} className="">
          <div className="flex flex-col md:flex-row gap-6 md:gap-10 w-full mx-auto mb-2">
            <div className="relative bg-[#373461] flex flex-col overflow-hidden w-full md:w-auto md:max-w-xs md:shrink-0 rounded-3xl shadow-sm shadow-[#373461]/25">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-10"
                style={{ background: "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)" }}
              />
              <h1 className="text-xl sm:text-2xl relative block py-5 px-5 sm:py-10 sm:px-7 font-semibold tracking-tight text-center md:text-start text-white">
                {faqLabel}
              </h1>
            </div>
            <div className="min-w-0 flex-1">
              <div className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-[#0A1F1C]/8 bg-white px-6 sm:px-8 shadow-sm">
                {faqs.map((faq, i) => (
                  <FAQItem key={i} faq={faq} index={i} />
                ))}
              </div>
            </div>
          </div>
        </motion.div>

        {/* ════════════════════════════
            BOTTOM CTA STRIP
        ════════════════════════════ */}
        <motion.div {...revealUp} className="relative mt-14 overflow-hidden rounded-3xl bg-linear-to-r from-[#373461] to-[#1c1a36] px-8 py-10 text-center md:px-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{ backgroundImage: "radial-gradient(circle at 80% 20%, #D4A954 0%, transparent 50%), radial-gradient(circle at 20% 80%, #373461 0%, transparent 50%)" }}
          />
          <p className="relative text-xs font-semibold uppercase tracking-widest text-[#ffffff]">{ctaEyebrow}</p>
          <h3 className="relative mt-3 font-serif text-2xl font-semibold text-white sm:text-3xl">{ctaHeading}</h3>
          <p className="relative mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-white/55">
            {ctaBody}
          </p>
          <div className="relative mt-8 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => setBookCallOpen(true)}
              className="group flex items-center gap-2 rounded-full bg-blue-500 px-5 py-3 text-sm font-semibold text-white shadow-lg sm:px-6 sm:py-3.5 sm:text-[15px] shadow-blue-500/30 transition-all hover:bg-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/20"
            >
              <Phone size={16} />
              {ctaPrimaryLabel}
            </button>
            <a href={ctaSecondaryHref} className="flex items-center gap-2 rounded-full border border-white/15 px-7 py-3.5 text-[15px] font-medium text-white/70 transition-all hover:border-white/30 hover:text-white">
              <HelpCircle size={16} />
              {ctaSecondaryLabel}
            </a>
          </div>
        </motion.div>
      </div>

      <div className="h-px bg-linear-to-r from-transparent via-[#0A1F1C]/10 to-transparent" />

      {bookCallOpen && <BookCallModal onClose={() => setBookCallOpen(false)} />}
    </section>
  );
}