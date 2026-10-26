import React, { useState } from "react";
import { motion } from "motion/react";
import { router, usePage } from "@inertiajs/react";
import {
  FileText,
  Building2,
  Palette,
  Monitor,
  Globe,
  ShieldCheck,
  ArrowRight,
  Gavel,
} from "lucide-react";

/* ─── Scroll-reveal helper ────────────────────────────────────────────
 * Fades/slides content into view the first time it enters the viewport.
 * `once: true` so it doesn't replay on every scroll up/down.          */
const revealUp = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.25 },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
};

/**
 * Formation — Services Section (Homepage)
 * Cream bg (#F7F5F0) — light section between dark neighbours.
 * Simple: eyebrow · headline · 6 service cards in a responsive grid
 */

// Icons are stored as plain strings since JSON can't hold a component
// reference — this maps that string back to the actual icon component.
const SERVICE_ICON_MAP = { FileText, Building2, Gavel, Monitor, Palette, Globe };

const DEFAULT_SERVICES = [
  {
    id: "name-reg",
    icon: FileText,
    color: "#373461",
    title: "Business Name Registration",
    body: "Reserve and register your business name with the CAC within 24–48 hours. Includes certificate delivery and a free name availability search.",
    cta: "Register a name",
    badge: null,
  },
  {
    id: "ltd-company",
    icon: Building2,
    color: "#1A3A5C",
    title: "Private Limited Company",
    body: "Incorporate a fully compliant RC-numbered company with Memorandum & Articles of Association, share allotment, and director filings.",
    cta: "Incorporate now",
    badge: "Most popular",
  },
  {
    id: "compliance",
    icon: Gavel,
    color: "#7B2D8B",
    title: "Compliance",
    body: "Keep your company in good standing with the CAC and CBN. We handle annual filings, tax registration, and other compliance requirements.",
    cta: "Stay compliant",
    badge: null,
  },
  {
    id: "secretarial",
    icon: Monitor,
    color: "#B3401F",
    title: "Secretarial Services",
    body: "Professional secretarial services to keep your company in good standing, including registered office, statutory records, and annual filings.",
    cta: "Get secretarial services",
    badge: null,
  },
  {
    id: "branding",
    icon: Palette,
    color: "#373461",
    title: "Business Branding",
    body: "Professional branding services to help your business stand out, including logo design, website development, and marketing materials.",
    cta: "Get branding services",
    badge: null,
  },
  {
    id: "global-setup",
    icon: Globe,
    color: "#1A3A5C",
    title: "Global Setup",
    body: "We help you set up your business in other countries, including company registration, bank account opening, and compliance with local regulations.",
    cta: "Set up globally",
    badge: null,
  },
];

// Maps each marketing card (DEFAULT_SERVICES' `id`) to the specific
// catalog item its "Get started" click should preselect in the order
// wizard, so it lands on that item's own intake question(s) instead of
// a blank catalog step — same idea as VirtualAddressCTA's package
// lookup. Packages are matched by `reference` (see PackageSeeder),
// services by `name` (see ServiceSeeder). "global-setup" has no
// corresponding catalog item (Formation doesn't sell international
// company setup as a line item), so it falls through to a generic,
// unseeded wizard open.
const SERVICE_CARD_TARGETS = {
  "name-reg": { kind: "package", match: (p) => p.reference === "PKG-001" },
  "ltd-company": { kind: "package", match: (p) => p.reference === "PKG-002" },
  compliance: { kind: "service", match: (s) => s.name === "Tax Clearance Certificate Processing" },
  secretarial: { kind: "service", match: (s) => s.name === "Corporate Structure Alteration" },
  branding: { kind: "package", match: (p) => p.reference === "PKG-004" },
};

export default function ServicesSection({ content = {} }) {
  const [hovered, setHovered] = useState(null);
  const { props: pageProps } = usePage();

  // Each card now goes straight to the matching item's own detail page
  // (/packages/{slug} or /services/{slug}) instead of opening the order
  // wizard. Cards with no catalog match (e.g. "global-setup") fall back
  // to the /services listing.
  function openServiceOrder(serviceId) {
    const target = SERVICE_CARD_TARGETS[serviceId];
    if (target) {
      const pool = target.kind === "package" ? pageProps?.packages || [] : pageProps?.services || [];
      const item = pool.find(target.match);
      if (item?.slug) {
        router.visit((target.kind === "package" ? "/packages/" : "/services/") + item.slug);
        return;
      }
    }
    router.visit("/services");
  }

  const overlayTitle = content.overlayTitle ?? "What we do";
  const heading = content.heading ?? "Everything your business needs — in one place.";
  const seeAllLabel = content.seeAllLabel ?? "See all services";
  const SERVICES = content.services?.length
    ? content.services.map((s) => ({ ...s, icon: SERVICE_ICON_MAP[s.icon] || FileText }))
    : DEFAULT_SERVICES;

  return (
    <>
    <section className="bg-gray-100 font-sans antialiased">
      <div className="h-px bg-linear-to-r from-transparent via-[#0A1F1C]/10 to-transparent" />

      <div className="mx-auto max-w-7xl px-6 py-20 lg:px-10 lg:py-24">

        {/* ── Header ── */}
        <motion.div {...revealUp} className="flex w-full mx-auto mb-2">
            <div className="relative bg-[#373461] flex flex-col md:flex-row w-full overflow-hidden rounded-3xl shadow-sm shadow-[#373461]/25">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-10"
                    style={{
                        background:
                        "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
                    }}
                />
                <h1 className="text-xl sm:text-2xl relative block py-5 px-5 sm:py-10 sm:px-7 font-semibold tracking-tight text-center md:text-start text-white md:shrink-0">
                    {overlayTitle}
                </h1>
                <div className="w-full py-2 px-6 pb-8 sm:px-7 md:py-10">

                    <h2 className="font-serif text-[1.6rem] font-bold sm:font-normal mb-4 max-w-3xl text-center md:text-start leading-[1.15] tracking-tight text-white sm:text-4xl lg:text-[3rem]">
                    {heading}
                    </h2>

                </div>
            </div>


        </motion.div>
        

        {/* ── Service cards grid ── */}
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((service) => {
            const Icon = service.icon;
            const isHovered = hovered === service.id;

            return (
              <motion.div
                key={service.id}
                role="button"
                tabIndex={0}
                onClick={() => openServiceOrder(service.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") openServiceOrder(service.id);
                }}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: (SERVICES.indexOf(service) % 3) * 0.08, ease: [0.22, 1, 0.36, 1] }}
                onMouseEnter={() => setHovered(service.id)}
                onMouseLeave={() => setHovered(null)}
                className="group relative flex flex-col rounded-2xl border bg-white p-6 transition-all duration-200 cursor-pointer"
                style={{
                  borderColor: isHovered ? service.color + "30" : "rgba(10,31,28,0.08)",
                  boxShadow: isHovered
                    ? `0 8px 32px ${service.color}12`
                    : "0 2px 12px rgba(10,31,28,0.05)",
                  transform: isHovered ? "translateY(-2px)" : "translateY(0)",
                }}
              >
                {/* Badge */}
                {service.badge && (
                  <span
                    className="absolute right-4 top-4 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                    style={{ background: service.color + "15", color: service.color }}
                  >
                    {service.badge}
                  </span>
                )}

                {/* Icon */}
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-200"
                  style={{
                    background: isHovered ? service.color + "18" : service.color + "0f",
                  }}
                >
                  <Icon size={20} style={{ color: service.color }} />
                </span>

                {/* Copy */}
                <h3 className="mt-4 font-serif text-lg font-semibold text-[#0A1F1C]">
                  {service.title}
                </h3>
                <p className="mt-2 flex-1 text-[14px] leading-relaxed text-[#0A1F1C]/60">
                  {service.body}
                </p>

                {/* CTA link */}
                <div className="mt-5 flex items-center gap-1.5 pt-4 border-t border-[#0A1F1C]/6">
                  <span
                    className="text-[13px] font-semibold transition-colors duration-200"
                    style={{ color: isHovered ? service.color : "#0A1F1C80" }}
                  >
                    {service.cta}
                  </span>
                  <ArrowRight
                    size={13}
                    className="transition-all duration-200"
                    style={{
                      color: isHovered ? service.color : "#0A1F1C40",
                      transform: isHovered ? "translateX(2px)" : "translateX(0)",
                    }}
                  />
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* ── Bottom strip ── */}
        <motion.div {...revealUp} className="mt-10 flex flex-col items-center gap-4 rounded-2xl border border-[#0A1F1C]/8 bg-white px-8 py-6 text-center sm:flex-row sm:justify-between sm:text-left">
          <p className="text-[14px] text-[#0A1F1C]/55">
            Want to learn more about our services?{" "}
            <span className="font-semibold text-[#0A1F1C]/80">
              
            </span>
          </p>
          <a href="/services" className="group flex items-center gap-2 rounded-full bg-blue-500 px-5 py-3 text-sm font-semibold text-white shadow-lg sm:px-6 sm:py-3.5 sm:text-[15px] shadow-blue-500/30 transition-all hover:bg-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/20">
            {seeAllLabel}
            <ArrowRight size={14} />
          </a>
        </motion.div>

      </div>

      <div className="h-px bg-linear-to-r from-transparent via-[#0A1F1C]/10 to-transparent" />
    </section>

    </>
  );
}