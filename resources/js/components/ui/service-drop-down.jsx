import React, { useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { usePage } from "@inertiajs/react";
import { ChevronDown, ArrowRight, Search, X, Check } from "lucide-react";
import { formatNaira } from "@/lib/package-display";
import { buildPhases } from "@/constants/service-phases";

/**
 * Formation — Services Dropdown Panel
 *
 * Three columns — START, OPERATE, GROW — each with a short description
 * (stacked on mobile). Under every column heading sit that phase's service
 * types as accordions, and each accordion lists its services. The whole tree comes from the database
 * (service_phases -> service_groups -> services, seeded by
 * ServicePhaseSeeder from DASformation_Services_Business_Phases.docx) via
 * the shared `services` prop (PackagesPageController::activeServices()),
 * grouped by buildPhases() in constants/service-phases.js — so names,
 * prices and links are always the live ones.
 */
const BRAND_COLOR = "#373461";

/**
 * Price badge for one service row. `price` is the live Service.price (a
 * decimal-cast numeric string); null means quote-only work, shown as "Quote" rather than ₦0.
 */
function ServicePriceTag({ price }) {
  if (price === null || price === undefined) {
    return <span className="shrink-0 text-[10.5px] font-medium text-[#0A1F1C]/35">Quote</span>;
  }
  return (
    <span className="shrink-0 rounded-full bg-[#373461]/8 px-2 py-0.5 text-[10.5px] font-bold text-[#373461]">
      {formatNaira(price)}
    </span>
  );
}

/* ─── One service type = one accordion ─────────────────────────────────── */
function TypeAccordion({ phase, type, isOpen, onToggle }) {
  const Icon = type.icon;
  const panelId = `svc-${phase.id}-${type.id}`;

  return (
    <div
      className="rounded-xl border bg-white transition-colors"
      style={{
        borderColor: isOpen ? phase.accent + "55" : "rgba(10,31,28,0.08)",
        background: isOpen ? phase.accent + "08" : "#fff",
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left"
      >
        <span className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ background: BRAND_COLOR + "15" }}
          >
            <Icon size={15} style={{ color: BRAND_COLOR }} />
          </span>
          <span className="min-w-0">
            <span className="block text-[13.5px] font-semibold leading-snug text-[#0A1F1C]">
              {type.title}
            </span>
            <span className="block text-[11.5px] text-[#0A1F1C]/40">
              {type.services.length} {type.services.length === 1 ? "service" : "services"}
            </span>
          </span>
        </span>
        <ChevronDown
          size={16}
          className="shrink-0 text-[#0A1F1C]/35 transition-transform duration-300"
          style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0)" }}
        />
      </button>

      <div
        id={panelId}
        style={{
          display: "grid",
          gridTemplateRows: isOpen ? "1fr" : "0fr",
          transition: "grid-template-rows 0.3s ease",
          visibility: isOpen ? "visible" : "hidden",
        }}
      >
        <div style={{ overflow: "hidden" }}>
          {type.services.length === 0 && (
            <p className="px-3 pb-3 text-[12.5px] text-[#0A1F1C]/45">Services coming soon.</p>
          )}
          <ul className="space-y-0.5 px-2 pb-3">
            {type.services.map((item) => (
              <li key={item.id}>
                <a
                  href={item.slug ? "/services/" + item.slug : "/services"}
                  className="group/item flex items-start justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-[#373461]/6"
                >
                  <span className="flex min-w-0 items-start gap-2">
                    <Check
                      size={13}
                      className="mt-0.5 shrink-0 text-[#0A1F1C]/35 group-hover/item:text-[#373461]"
                    />
                    <span className="min-w-0 text-[13px] leading-snug text-[#0A1F1C]/75 group-hover/item:text-[#373461]">
                      {item.name}
                    </span>
                  </span>
                  <ServicePriceTag price={item.price} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ─── One phase column (START / OPERATE / GROW) ────────────────────────── */
function PhaseRow({ phase, openIds, onToggle, forceOpen }) {
  const PhaseIcon = phase.icon;

  return (
    <section className="py-6 first:pt-2 lg:py-5 lg:first:pt-5">
      {/* Phase heading + description */}
      <div className="mb-4">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
            style={{ background: phase.accent }}
          >
            <PhaseIcon size={17} />
          </span>
          <h3
            className="text-[15px] font-extrabold uppercase tracking-[0.18em]"
            style={{ color: phase.accent }}
          >
            {phase.label}
          </h3>
        </div>
        <p className="mt-2 text-[13px] font-semibold leading-snug text-[#0A1F1C]/80">
          {phase.tagline}
        </p>
        <p className="mt-1 text-[12.5px] leading-relaxed text-[#0A1F1C]/50">
          {phase.description}
        </p>
      </div>

      {/* Service types as accordions */}
      <div className="grid items-start gap-3">
        {phase.types.map((type) => {
          const key = phase.id + ":" + type.id;
          return (
            <TypeAccordion
              key={type.id}
              phase={phase}
              type={type}
              isOpen={forceOpen || !!openIds[key]}
              onToggle={() => onToggle(key)}
            />
          );
        })}
      </div>
    </section>
  );
}

/* ══════════════════════════════════════════════════════════════════════
   MAIN EXPORT — Services Dropdown Panel
   Usage: drop into nav as <ServicesDropdownPanel onClose={...} />
   Also renders standalone (e.g. inside the mobile menu) via `standalone`.
══════════════════════════════════════════════════════════════════════ */
export default function ServicesDropdownPanel({ onClose, standalone = false, services: servicesProp }) {
  const pageProps = usePage().props;
  const services = servicesProp ?? pageProps.services ?? [];
  const navTypes = pageProps.navTypes ?? [];
  // Backend value: Admin > Website Pages > Site Header > "Header CTA
  // button" > mobilePhone, shared on every marketing page as `header`.
  const phone = pageProps.header?.cta?.mobilePhone;

  const [query, setQuery] = useState("");
  const [openIds, setOpenIds] = useState({});
  const panelRef = useRef(null);

  const phases = useMemo(() => buildPhases(services, navTypes), [services, navTypes]);
  const totalServices = useMemo(
    () => phases.reduce((n, p) => n + p.types.reduce((m, t) => m + t.services.length, 0), 0),
    [phases]
  );

  const q = query.trim().toLowerCase();

  // While searching: keep only matching services (a type-title match keeps
  // the whole type) and auto-expand what's left.
  const filtered = useMemo(() => {
    if (!q) return phases;
    return phases
      .map((phase) => ({
        ...phase,
        types: phase.types
          .map((type) => ({
            ...type,
            services: type.title.toLowerCase().includes(q)
              ? type.services
              : type.services.filter((s) => s.name.toLowerCase().includes(q)),
          }))
          .filter((type) => type.services.length > 0 || type.title.toLowerCase().includes(q)),
      }))
      .filter((phase) => phase.types.length > 0);
  }, [phases, q]);

  function toggle(key) {
    setOpenIds((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <motion.div
      ref={panelRef}
      onMouseLeave={onClose}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      {...(standalone ? { whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.15 } } : {})}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className={
        standalone
          ? "w-full rounded-3xl bg-white shadow-sm"
          : "absolute left-1/2 top-full z-50 mt-2 w-[min(96vw,1040px)] -translate-x-1/2 overflow-hidden rounded-2xl bg-white shadow-xl shadow-[#0A1F1C]/10"
      }
    >
      {/* Header: search + close */}
      <div className="flex items-center gap-3 border-b border-[#0A1F1C]/6 px-6 py-4">
        <Search size={16} className="shrink-0 text-[#0A1F1C]/30" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search all ${totalServices} services…`}
          className="flex-1 bg-transparent text-[14px] text-[#0A1F1C] outline-none placeholder:text-[#0A1F1C]/35"
        />
        <span className="hidden shrink-0 rounded-full bg-[#373461]/8 px-2.5 py-0.5 text-[11px] font-bold text-[#373461] sm:block">
          {phases.length} phases
        </span>
        {!standalone && onClose && (
          <button onClick={onClose} aria-label="Close" className="text-[#0A1F1C]/30 hover:text-[#0A1F1C]">
            <X size={16} />
          </button>
        )}
      </div>

      {/* Phase columns */}
      <div className="max-h-[62vh] divide-y divide-[#0A1F1C]/6 overflow-y-auto px-4 sm:px-6 lg:grid lg:grid-cols-3 lg:items-start lg:gap-x-6 lg:divide-y-0">
        {filtered.length === 0 ? (
          <p className="py-10 text-center text-[14px] text-[#0A1F1C]/40 lg:col-span-3">
            {q ? `No services match "${query}".` : "Services are being updated — please check back shortly."}
          </p>
        ) : (
          filtered.map((phase) => (
            <PhaseRow
              key={phase.id}
              phase={phase}
              openIds={openIds}
              onToggle={toggle}
              forceOpen={!!q}
            />
          ))
        )}
      </div>

      {/* Footer CTA strip */}
      <div className="flex flex-col items-start justify-between gap-3 border-t border-[#0A1F1C]/6 bg-gray-100 px-6 py-3 sm:flex-row sm:items-center">
        <span className="text-[12px] text-[#0A1F1C]/45">
          {phone ? (
            <>
              Can't find what you need? Call{" "}
              <span className="font-semibold text-[#0A1F1C]/65">{phone}</span> or chat with an advisor.
            </>
          ) : (
            "Can't find what you need? Chat with an advisor."
          )}
        </span>
        <a
          href="/services"
          className="flex items-center gap-1 text-[13px] font-semibold text-[#373461] transition-colors hover:text-[#19182e]"
        >
          View full services page
          <ArrowRight size={13} />
        </a>
      </div>
    </motion.div>
  );
}