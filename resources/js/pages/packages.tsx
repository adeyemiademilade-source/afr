import { Head } from "@inertiajs/react";
import { useMemo, useState } from "react";
import { Check, X, ArrowRight, Phone, ChevronDown, Star, Clock } from "lucide-react";
import ScrollMeter from "@/components/ui/scroll-meter";
import Header3 from "@/components/ui/header-3";
import CTAFooter from "@/components/ui/cta-footer";
import {
  accentForIndex,
  iconForFeature,
  billingCycleLabel,
  ctaForPackage,
  formatNaira,
  buildComparisonGroups,
  distinctBillingCycles,
} from "@/lib/package-display";

/**
 * Formation — Packages Page
 * Package cards, feature comparison table, and the add-on marketplace are
 * all driven by the live `packages` / `services` catalog (see
 * PackagesPageController), not hardcoded data.
 */

interface ServiceType {
  id: number;
  name: string;
}

interface PackageService {
  id: number;
  reference: string;
  name: string;
  description: string | null;
  price: number;
  service_type?: ServiceType | null;
}

interface Package {
  id: number;
  reference: string;
  name: string;
  tagline: string | null;
  description: string | null;
  photo_url: string | null;
  price: number;
  billing_cycle: string;
  turnaround_estimate: string | null;
  features: string[];
  is_featured: boolean;
  sort_order: number;
  computed_services_total: number;
  savings_amount: number;
  savings_percent: number;
  services: PackageService[];
}

interface AddonService {
  id: number;
  name: string;
  description: string | null;
  price: number;
  service_type?: ServiceType | null;
}

interface PackagesPageProps {
  packages: Package[];
  services: AddonService[];
}

function SectionEyebrow({ light, label }: { light?: boolean; label: string }) {
  return (
    <div className="flex items-center justify-center max-w-full gap-2 mb-4">
      <span className={`h-px w-8 ${light ? "bg-white/20" : "bg-gray-300"}`} />
      <span className={`text-xs font-semibold uppercase tracking-widest ${light ? "text-white/40" : "text-gray-300"}`}>
        {label}
      </span>
      <span className={`h-px w-8 ${light ? "bg-white/20" : "bg-gray-300"}`} />
    </div>
  );
}

function CellTick({ value }: { value: boolean }) {
  if (value) return <Check size={16} strokeWidth={2.5} className="mx-auto" style={{ color: "#ffffff" }} />;
  return <X size={15} strokeWidth={2} className="mx-auto text-white/18" />;
}

function PackageCard({ pkg, index }: { pkg: Package; index: number }) {
  const isFeatured = pkg.is_featured;
  const color = accentForIndex(index);
  const number = String(index + 1).padStart(2, "0");

  return (
    <div
      className="relative flex flex-col overflow-hidden rounded-3xl transition-all duration-300 hover:-translate-y-1"
      style={{
        background: isFeatured ? "#373461" : "#FFFFFF",
        border: isFeatured ? "none" : "1px solid rgba(10,31,28,0.09)",
        boxShadow: isFeatured ? "0 24px 64px rgba(10,31,28,0.35)" : "0 4px 24px rgba(10,31,28,0.06)",
      }}
    >
      {/* Photo banner — falls back to a plain gradient when no photo_url is set */}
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
        <span
          className="absolute bottom-4 left-5 font-serif text-5xl font-bold leading-none select-none"
          style={{ color: "rgba(255,255,255,0.12)" }}
        >
          {number}
        </span>
        {isFeatured && (
          <span className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-[#D4A954] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#373461]">
            <Star size={10} className="fill-current" /> Most popular
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-7">
        {/* Header */}
        <div className="mb-5">
          <p className="text-[11px] font-bold uppercase tracking-widest mb-1" style={{ color: isFeatured ? "#999999" : color + "99" }}>
            Package {number}
          </p>
          <h3 className="font-serif text-2xl font-semibold leading-tight" style={{ color: isFeatured ? "#ffffff" : "#373461" }}>
            {pkg.name}
          </h3>
          {pkg.tagline && (
            <p className="mt-0.5 text-[14px] italic" style={{ color: isFeatured ? "rgba(255,255,255,0.50)" : "rgba(10,31,28,0.50)" }}>
              {pkg.tagline}
            </p>
          )}
        </div>

        {/* Price */}
        <div className="mb-2 flex items-end gap-2">
          <span className="font-serif text-4xl font-bold leading-none" style={{ color: isFeatured ? "#ffffff" : "#373461" }}>
            {formatNaira(pkg.price)}
          </span>
          <p className="mb-1 text-[11px]" style={{ color: isFeatured ? "rgba(255,255,255,0.35)" : "rgba(10,31,28,0.35)" }}>
            {billingCycleLabel(pkg.billing_cycle)}
          </p>
        </div>

        {/* Real savings vs. buying services individually */}
        {pkg.savings_amount > 0 && (
          <p className="mb-4 text-[12.5px] font-semibold" style={{ color: isFeatured ? "#D4A954" : "#0B6E4F" }}>
            <span className="line-through opacity-50 mr-1.5">{formatNaira(pkg.computed_services_total)}</span>
            Save {formatNaira(pkg.savings_amount)} ({pkg.savings_percent}%)
          </p>
        )}

        {/* Turnaround — only rendered when the admin has set one */}
        {pkg.turnaround_estimate && (
          <div className="mb-5 flex items-center gap-2 rounded-xl px-3.5 py-2" style={{ background: color + (isFeatured ? "22" : "10") }}>
            <Clock size={13} style={{ color }} />
            <span className="text-[12px] font-semibold" style={{ color }}>
              Est. turnaround: {pkg.turnaround_estimate}
            </span>
          </div>
        )}

        {pkg.description && (
          <p className="mb-5 text-[13px] leading-relaxed" style={{ color: isFeatured ? "rgba(255,255,255,0.60)" : "rgba(10,31,28,0.60)" }}>
            {pkg.description}
          </p>
        )}

        {/* Features list — driven by packages.features (plain strings) */}
        <div className="mb-6 flex-1">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: isFeatured ? "rgba(255,255,255,0.30)" : "rgba(10,31,28,0.30)" }}>
            What's included
          </p>
          <ul className="space-y-2.5">
            {pkg.features.map((label) => {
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

        {/* CTA */}
        <button
          className="flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-[15px] font-semibold transition-all hover:opacity-90 active:scale-[0.98]"
          style={isFeatured ? { background: "transparent", color: "#ffffff", border: "1px solid #ffffff" } : { background: color, color: "#ffffff" }}
        >
          {ctaForPackage(pkg)}
          <ArrowRight size={15} />
        </button>
        <p className="mt-2.5 text-center text-[11px]" style={{ color: isFeatured ? "rgba(255,255,255,0.25)" : "rgba(10,31,28,0.30)" }}>
          All statutory fees included · No hidden charges
        </p>
      </div>
    </div>
  );
}

export default function PackagesPage({ packages, services }: PackagesPageProps) {
  const [compareOpen, setCompareOpen] = useState(false);
  const [selectedAddons, setSelectedAddons] = useState<number[]>([]);
  const [cycleFilter, setCycleFilter] = useState<string | null>(null);

  const availableCycles = useMemo(() => distinctBillingCycles(packages), [packages]);
  const visiblePackages = useMemo(
    () => (cycleFilter ? packages.filter((p) => p.billing_cycle === cycleFilter) : packages),
    [packages, cycleFilter]
  );
  const compareGroups = useMemo(() => buildComparisonGroups(visiblePackages), [visiblePackages]);
  const totalFeatureRows = compareGroups.reduce((a, g) => a + g.rows.length, 0);

  function toggleAddon(id: number) {
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]));
  }

  const selectedAddonNames = services.filter((s) => selectedAddons.includes(s.id)).map((s) => s.name);

  return (
    <>
      <Head title="Business Packages - DAS Formation">
        <link rel="preconnect" href="https://fonts.bunny.net" />
        <link href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600" rel="stylesheet" />
      </Head>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&display=swap');
        * { font-family: 'Poppins', sans-serif; }
      `}</style>

      <div className="font-sans antialiased bg-white">
        <ScrollMeter containerRef={null} />
        <Header3 />

        {/* ════════════════════════════
            PACKAGE CARDS
        ════════════════════════════ */}
        <section className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
          <div className="mb-8 text-center">
            <SectionEyebrow label="Choose your package" />
            <h2 className="font-serif text-3xl font-semibold text-[#373461] sm:text-4xl">One price. Everything included.</h2>
            <p className="mx-auto mt-3 max-w-xl text-[15px] text-[#373461]/55">
              Every Formation package includes all statutory fees, courier delivery of your documents, and free lifetime customer support — no surprises, no add-ons you didn't agree to.
            </p>

            {availableCycles.length > 1 && (
              <div className="mt-10 inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-gray-300/30 shadow-sm bg-white p-1">
                <button
                  onClick={() => setCycleFilter(null)}
                  className="rounded-full px-5 py-2.5 text-[14px] font-semibold transition-all duration-200"
                  style={{ background: cycleFilter === null ? "#373461" : "transparent", color: cycleFilter === null ? "#ffffff" : "#37346150" }}
                >
                  All packages
                </button>
                {availableCycles.map((cycle) => (
                  <button
                    key={cycle}
                    onClick={() => setCycleFilter(cycle)}
                    className="rounded-full px-5 py-2.5 text-[14px] font-semibold capitalize transition-all duration-200"
                    style={{ background: cycleFilter === cycle ? "#373461" : "transparent", color: cycleFilter === cycle ? "#ffffff" : "#37346150" }}
                  >
                    {billingCycleLabel(cycle)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {visiblePackages.length === 0 ? (
            <p className="text-center text-[14px] text-[#373461]/50">No packages are available right now — check back soon.</p>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-[repeat(auto-fit,minmax(300px,1fr))]">
              {visiblePackages.map((pkg, i) => (
                <PackageCard key={pkg.id} pkg={pkg} index={i} />
              ))}
            </div>
          )}

          {/* Unsure CTA */}
          <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-[#373461]/8 bg-white px-8 py-6 text-center shadow-sm sm:flex-row sm:justify-between sm:text-left">
            <div>
              <p className="font-semibold text-[#373461]">Not sure which package to choose?</p>
              <p className="mt-1 text-[14px] text-[#373461]/55">
                Book a free 15-minute advisory call and our team will recommend the right option for your business stage and goals.
              </p>
            </div>
            <a href="#" className="shrink-0 flex items-center gap-2 rounded-full border border-[#373461]/30 bg-[#373461]/5 px-6 py-3 text-[14px] font-semibold text-[#373461] transition-all hover:bg-[#373461]/10">
              <Phone size={14} /> Book a free call
            </a>
          </div>
        </section>

        {/* ════════════════════════════
            FULL FEATURE COMPARISON — built from each package's real services
        ════════════════════════════ */}
        <section id="comparison" className="bg-linear-to-r from-[#272544] to-[#111025]">
          <div className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
            <SectionEyebrow light label="Compare packages" />
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-serif text-3xl font-semibold text-white sm:text-4xl">Full feature comparison</h2>
                <p className="mt-2 max-w-xl text-[15px] text-white/50">Every included service across all packages — grouped by category.</p>
              </div>
              <button
                onClick={() => setCompareOpen((v) => !v)}
                className="flex shrink-0 items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-[13px] font-semibold text-white/65 transition-all hover:border-white/30 hover:text-white"
              >
                <ChevronDown size={15} className="transition-transform duration-300" style={{ transform: compareOpen ? "rotate(180deg)" : "rotate(0)" }} />
                {compareOpen ? "Collapse" : "Expand"} full table
              </button>
            </div>

            <div className="overflow-x-auto rounded-t-2xl border border-white/8">
              <div
                className="grid min-w-[560px] border-b border-white/8 bg-white/4"
                style={{ gridTemplateColumns: `1.6fr repeat(${visiblePackages.length}, 1fr)` }}
              >
                <div className="px-5 py-4" />
                {visiblePackages.map((pkg, i) => (
                  <div key={pkg.id} className="border-l border-white/8 px-4 py-4 text-center">
                    <p className="font-serif text-[15px] font-semibold text-white">{pkg.name}</p>
                    <p className="mt-0.5 text-[12px] font-semibold" style={{ color: pkg.is_featured ? "#D4A954" : accentForIndex(i) }}>
                      {formatNaira(pkg.price)}
                    </p>
                    {pkg.is_featured && (
                      <span className="mt-1.5 inline-block rounded-full bg-[#D4A954] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#373461]">
                        Popular
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ display: "grid", gridTemplateRows: compareOpen ? "1fr" : "0fr", transition: "grid-template-rows 0.4s ease" }}>
                <div style={{ overflow: "hidden" }}>
                  <div className="min-w-[560px]">
                    {compareGroups.map((group, gi) => (
                      <div key={group.heading}>
                        <div
                          className="grid border-b border-white/5 bg-white/3"
                          style={{ gridTemplateColumns: `1.6fr repeat(${visiblePackages.length}, 1fr)` }}
                        >
                          <div className="px-5 py-3">
                            <p className="text-[10px] font-bold uppercase tracking-widest text-white/35">{group.heading}</p>
                          </div>
                          {visiblePackages.map((pkg) => (
                            <div key={pkg.id} className="border-l border-white/5 px-4 py-3" style={{ background: pkg.is_featured ? "rgba(212,169,84,0.04)" : "transparent" }} />
                          ))}
                        </div>
                        {group.rows.map((row, ri) => (
                          <div
                            key={row.label}
                            className="grid border-b border-white/4 last:border-0"
                            style={{
                              gridTemplateColumns: `1.6fr repeat(${visiblePackages.length}, 1fr)`,
                              background: ri % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)",
                            }}
                          >
                            <div className="px-5 py-3 text-[13px] text-white/60">{row.label}</div>
                            {row.values.map((val, ci) => (
                              <div
                                key={ci}
                                className="flex items-center justify-center border-l border-white/4 px-4 py-3"
                                style={{ background: visiblePackages[ci].is_featured ? "rgba(212,169,84,0.04)" : "transparent" }}
                              >
                                <CellTick value={val} />
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid min-w-[560px] border-t border-white/8 bg-white/3" style={{ gridTemplateColumns: `1.6fr repeat(${visiblePackages.length}, 1fr)` }}>
                <div className="px-5 py-4 text-[12px] font-semibold text-white/30">All fees included</div>
                {visiblePackages.map((pkg, i) => (
                  <div key={pkg.id} className="flex items-center justify-center border-l border-white/8 px-4 py-4">
                    <button
                      className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-semibold transition-all hover:scale-105"
                      style={pkg.is_featured ? { background: "#D4A954", color: "#373461" } : { border: `1px solid ${accentForIndex(i)}50`, color: accentForIndex(i) }}
                    >
                      {ctaForPackage(pkg)} <ArrowRight size={11} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {!compareOpen && (
              <p className="mt-3 text-center text-[12px] text-white/25">
                Click "Expand full table" to compare all {totalFeatureRows} services across {visiblePackages.length} packages.
              </p>
            )}
          </div>
        </section>

        {/* ════════════════════════════
            SERVICES MARKETPLACE — the full active service catalog
        ════════════════════════════ */}
        <section className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
          <SectionEyebrow label="Services marketplace" />
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-serif text-3xl font-semibold text-[#373461] sm:text-4xl">Need something more?</h2>
              <p className="mt-2 max-w-xl text-[15px] text-[#373461]/55">
                Every business is different. Customise your package by adding any of the services below — our team will build a bespoke quote tailored to your exact needs.
              </p>
            </div>
            {selectedAddons.length > 0 && (
              <div className="shrink-0 flex items-center gap-3">
                <span className="rounded-full bg-[#0B6E4F]/10 px-3 py-1 text-[13px] font-semibold text-[#0B6E4F]">{selectedAddons.length} selected</span>
                <a href="#" className="flex items-center gap-1.5 rounded-full bg-[#0B6E4F] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#09573F]">
                  Get custom quote <ArrowRight size={13} />
                </a>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            {services.map((service) => {
              const Icon = iconForFeature(service.name);
              const isSelected = selectedAddons.includes(service.id);
              const color = "#373461";
              return (
                <button
                  key={service.id}
                  onClick={() => toggleAddon(service.id)}
                  className="flex items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-semibold transition-all duration-150"
                  style={{
                    background: isSelected ? color + "12" : "#FFFFFF",
                    borderColor: isSelected ? color : "rgba(10,31,28,0.10)",
                    color: isSelected ? color : "rgba(10,31,28,0.65)",
                    boxShadow: isSelected ? `0 0 0 1px ${color}` : "0 1px 4px rgba(10,31,28,0.06)",
                  }}
                >
                  <Icon size={14} style={{ color: isSelected ? color : "rgba(10,31,28,0.35)" }} />
                  {service.name}
                  {isSelected && <Check size={12} strokeWidth={2.5} style={{ color }} />}
                </button>
              );
            })}
          </div>

          {selectedAddons.length > 0 && (
            <div className="mt-6 rounded-2xl border border-[#0B6E4F]/20 bg-[#0B6E4F]/5 px-6 py-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-[#373461]">
                    {selectedAddons.length} add-on{selectedAddons.length > 1 ? "s" : ""} selected
                  </p>
                  <p className="mt-0.5 text-[13px] text-[#373461]/55">{selectedAddonNames.join(" · ")}</p>
                </div>
                <a href="#" className="shrink-0 flex items-center gap-2 rounded-full bg-[#0B6E4F] px-6 py-3 text-[14px] font-semibold text-white transition hover:bg-[#09573F]">
                  Request custom quote <ArrowRight size={14} />
                </a>
              </div>
            </div>
          )}

          <p className="mt-5 text-[13px] text-[#373461]/40">
            Select the services you're interested in and click "Get custom quote" — our team will respond within one business day with a tailored proposal.
          </p>
        </section>

        {/* ════════════════════════════
            FAQ STRIP — static marketing copy, not catalog data
        ════════════════════════════ */}
        <section className="relative overflow-hidden bg-linear-to-r from-gray-900 to-gray-600">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-25 -bottom-80 h-[420px] w-[420px] rounded-full opacity-[0.08]"
            style={{ background: "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)" }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-32 -top-30 h-[420px] w-[420px] rounded-full opacity-[0.08]"
            style={{ background: "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)" }}
          />
          <div className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
            <SectionEyebrow light label="Common questions" />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { q: "Are all statutory fees included?", a: "Yes. Every Formation package includes all statutory filing fees, government charges, and courier delivery costs. The price you see is the price you pay." },
                { q: "Can I upgrade my package later?", a: "Absolutely. You can upgrade to a higher package at any time — you'll only pay the difference. Our team handles the additional filings on your behalf." },
                { q: "What documents do I need to provide?", a: "A valid government-issued ID (National ID, international passport, or driver's licence) and a recent utility bill for each director. For company registrations, we'll guide you through everything." },
                { q: "How do I receive my documents?", a: "Scanned copies are emailed immediately upon approval. Original certificates are couriered to your specified address within 3–5 working days of issuance." },
                { q: "What happens if my application is rejected?", a: "We refile at no additional charge in the event of a rejection due to name conflict or documentation issues. Our compliance rate is above 98%." },
                { q: "Do you offer ongoing compliance support?", a: "Yes — annual returns filing, change of directors, and regulatory filings are all available as add-ons through the services marketplace above." },
              ].map(({ q, a }) => (
                <div key={q} className="rounded-2xl border border-white/8 bg-white/4 p-6">
                  <p className="font-serif text-base font-semibold text-white mb-2">{q}</p>
                  <p className="text-[13px] leading-relaxed text-white/55">{a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
      <CTAFooter />
    </>
  );
}