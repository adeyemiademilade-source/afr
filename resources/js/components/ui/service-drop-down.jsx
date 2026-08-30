import React, { useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { usePage } from "@inertiajs/react";
import {
  ChevronDown, ArrowRight, Search, X, FileText, Check,
  // category icons
  MapPin, Users, Calculator, ReceiptText, Banknote, Copyright, Lock,
  Plane, Globe2, Gavel, Palette, Megaphone, Building2, Landmark,
  Handshake, Shield, Award, FileBadge,
} from "lucide-react";
import { groupServicesByType } from "@/lib/package-display";

/**
 * Formation — Services Dropdown Panel
 * Renders live categories/services from the database (see
 * PackagesPageController::activeServices(), shared globally via
 * HandleInertiaRequests) instead of a hardcoded catalogue. Every service
 * item uses a plain Check icon; category icons come from a small fixed
 * lookup below since category names are a known, controlled set.
 */

/* ─── Category icon lookup, keyed by service_types.slug ──────────────── */
const CATEGORY_ICONS = {
  // corporate services catalogue
  "address": MapPin,
  "hr-operations": Users,
  "accounting": Calculator,
  "corporate-secretarial": FileText,
  "tax-advisory-regularization": ReceiptText,
  "corporate-banking": Banknote,
  "intellectual-property-protection": Copyright,
  "data-protection-governance": Lock,
  "export-licence": Plane,
  "free-trade-enterprise": Globe2,
  "compliance-license-regulatory": Gavel,
  "branding": Palette,
  "digital-marketing": Megaphone,
  // registration-type catalogue
  "business-name": Building2,
  "private-limited-company": Building2,
  "public-limited-company": Landmark,
  "limited-liability-partnership": Handshake,
  "incorporated-trustees-ngo": Shield,
  "trademark": Award,
  "name-reservation": FileBadge,
  "tin-vat": ReceiptText,
  "virtual-address": MapPin,
};
const DEFAULT_CATEGORY_ICON = FileText;
const BRAND_COLOR = "#373461";

function iconForCategory(slug) {
  return CATEGORY_ICONS[slug] ?? DEFAULT_CATEGORY_ICON;
}

/* ─── Single category column (used in mega-menu desktop view) ───────────── */
function CategoryColumn({ category }) {
  const Icon = iconForCategory(category.id);
  return (
    <div className="min-w-55">
      <div className="mb-3 flex items-center gap-2">
        <span
          className="flex h-7 w-7 items-center justify-center rounded-lg"
          style={{ background: BRAND_COLOR + "18" }}
        >
          <Icon size={14} style={{ color: BRAND_COLOR }} />
        </span>
        <p className="text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/70">
          {category.title}
        </p>
      </div>
      <ul className="space-y-0.5">
        {category.items.map((item) => (
          <li key={item.id}>
            <a
              href={"/services#" + category.id}
              className="group/item flex items-start gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-[#373461]/6"
            >
              <Check size={13} className="mt-0.5 shrink-0 text-[#0A1F1C]/35 group-hover/item:text-[#373461]" />
              <span className="min-w-0">
                <span className="block text-[13px] leading-snug text-[#0A1F1C]/75 group-hover/item:text-[#373461]">
                  {item.name}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ─── Accordion category (used in mobile / compact list view) ──────────── */
function CategoryAccordion({ category, isOpen, onToggle }) {
  const Icon = iconForCategory(category.id);
  return (
    <div className="border-b border-[#0A1F1C]/6 last:border-0">
      <button
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 py-4 text-left"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: BRAND_COLOR + "15" }}>
            <Icon size={16} style={{ color: BRAND_COLOR }} />
          </span>
          <div>
            <p className="text-[14px] font-semibold text-[#0A1F1C]">{category.title}</p>
            <p className="text-[12px] text-[#0A1F1C]/40">{category.items.length} services</p>
          </div>
        </div>
        <ChevronDown
          size={16}
          className="shrink-0 text-[#0A1F1C]/35 transition-transform duration-300"
          style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0)" }}
        />
      </button>

      <div
        style={{
          display: "grid",
          gridTemplateRows: isOpen ? "1fr" : "0fr",
          transition: "grid-template-rows 0.3s ease",
        }}
      >
        <div style={{ overflow: "hidden" }}>
          <ul className="pb-4 pl-12 space-y-1">
            {category.items.map((item) => (
              <li key={item.id}>
                <a
                  href={"/services#" + category.id}
                  className="flex items-start gap-2.5 rounded-lg px-2 py-2 text-[13px] text-[#0A1F1C]/65 hover:bg-[#373461]/5 hover:text-[#373461]"
                >
                  <Check size={13} className="mt-0.5 shrink-0" style={{ color: BRAND_COLOR }} />
                  <span>{item.name}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════
   MAIN EXPORT — Services Dropdown Panel
   Usage: drop into nav as <ServicesDropdownPanel onClose={...} />
   Also renders standalone (e.g. as a full directory section) via `standalone`.
══════════════════════════════════════════════════════════════════════ */
export default function ServicesDropdownPanel({ onClose, standalone = false, services: servicesProp }) {
  const pageProps = usePage().props;
  const services = servicesProp ?? pageProps.services ?? [];

  const [query, setQuery] = useState("");
  const [openIds, setOpenIds] = useState({});
  const panelRef = useRef(null);

  const categories = useMemo(() => groupServicesByType(services), [services]);

  const filtered = categories
    .map((cat) => ({
      ...cat,
      items: cat.items.filter((i) =>
        (cat.title + " " + i.name).toLowerCase().includes(query.toLowerCase())
      ),
    }))
    .filter((cat) => cat.items.length > 0);

  function toggle(id) {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  // Desktop: split categories into 4 columns of ~equal length for the mega-panel
  const COLS = 4;
  const columns = Array.from({ length: COLS }, () => []);
  filtered.forEach((cat, i) => columns[i % COLS].push(cat));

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
        <Search size={16} className="text-[#0A1F1C]/30 shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search all ${services.length} services…`}
          className="flex-1 bg-transparent text-[14px] text-[#0A1F1C] placeholder:text-[#0A1F1C]/35 outline-none"
        />
        <span className="hidden shrink-0 rounded-full bg-[#373461]/8 px-2.5 py-0.5 text-[11px] font-bold text-[#373461] sm:block">
          {categories.length} categories
        </span>
        {!standalone && onClose && (
          <button onClick={onClose} aria-label="Close" className="text-[#0A1F1C]/30 hover:text-[#0A1F1C]">
            <X size={16} />
          </button>
        )}
      </div>

      {/* Desktop: multi-column mega-panel */}
      <div className="hidden max-h-[60vh] overflow-y-auto px-6 py-6 lg:grid lg:grid-cols-4 lg:gap-x-8 lg:gap-y-8">
        {filtered.length === 0 ? (
          <p className="col-span-4 py-10 text-center text-[14px] text-[#0A1F1C]/40">
            No services match "{query}".
          </p>
        ) : (
          columns.map((col, ci) => (
            <div key={ci} className="space-y-8">
              {col.map((cat) => (
                <CategoryColumn key={cat.id} category={cat} />
              ))}
            </div>
          ))
        )}
      </div>

      {/* Mobile / tablet: accordion list */}
      <div className="max-h-[60vh] overflow-y-auto px-4 lg:hidden">
        {filtered.length === 0 ? (
          <p className="py-10 text-center text-[14px] text-[#0A1F1C]/40">
            No services match "{query}".
          </p>
        ) : (
          filtered.map((cat) => (
            <CategoryAccordion
              key={cat.id}
              category={cat}
              isOpen={!!openIds[cat.id]}
              onToggle={() => toggle(cat.id)}
            />
          ))
        )}
      </div>

      {/* Footer CTA strip */}
      <div className="flex flex-col items-start justify-between gap-3 border-t border-[#0A1F1C]/6 bg-gray-100 px-6 py-3 sm:flex-row sm:items-center">
        <span className="text-[12px] text-[#0A1F1C]/45">
          Can't find what you need? Call{" "}
          <span className="font-semibold text-[#0A1F1C]/65">0800 123 4567</span> or chat with an advisor.
        </span>
        <a
          href="/services"
          className="flex items-center gap-1 text-[13px] font-semibold text-[#373461] transition-colors hover:text-[#19182e] "
        >
          View full services page
          <ArrowRight size={13} />
        </a>
      </div>
    </motion.div>
  );
}