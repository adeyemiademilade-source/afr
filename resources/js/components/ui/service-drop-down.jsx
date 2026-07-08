import React, { useState, useRef, useEffect } from "react";
import {
  ChevronDown, ArrowRight, Search,
  Palette, MapPin, Users, Calculator, FileText, Landmark,
  Building2, Banknote, Shield, Database, Plane, Globe2, BookOpen,
  Megaphone, ScrollText, X,
  // sub-icons
  Image, CreditCard, Globe, AtSign,
  Building, Archive, DoorOpen, Inbox, Briefcase,
  Phone, UserCheck, FileSignature, BookText, ShieldAlert, ClipboardList,
  BookCopy, NotebookPen, Wallet,
  Stamp, FileBadge,
  ReceiptText,
  Handshake,
  Copyright,
  Lock,
  Award, BadgeCheck, FileCheck2,
  CheckCircle2, FilePlus2, Ticket,
  Share2, BadgeDollarSign, SearchCheck, MailPlus, PenTool,
  Gavel, Radio,
} from "lucide-react";

/**
 * Formation — Services Dropdown Panel
 * Built from the full service catalogue in Services.docx.
 * Designed to slot into the main nav's "Services" trigger (mega-menu style),
 * but also works as a standalone full-page service directory section.
 *
 * 18 categories grouped under colour-coded titles, each expandable.
 */

/* ─── Full service catalogue, grouped under titled categories ───────────── */
const SERVICE_CATEGORIES = [
  
  {
    id: "address",
    title: "Address",
    icon: MapPin,
    color: "#373461",
    items: [
      { icon: Building,   label: "Virtual Office" },
      { icon: MapPin,     label: "Registered Business Address" },
      { icon: Inbox,      label: "Digital Mailroom Service" },
      { icon: DoorOpen,   label: "Meeting Room" },
      { icon: Archive,    label: "Mail Handling" },
      { icon: Briefcase,  label: "Coworking Spaces" },
    ],
  },
  {
    id: "hr",
    title: "HR Operations",
    icon: Users,
    color: "#373461",
    items: [
      { icon: Phone,        label: "Call Answering Services" },
      { icon: UserCheck,    label: "Virtual Personal Assistant" },
      { icon: FileSignature,label: "Standardized Employment Contract Template" },
      { icon: BookText,     label: "Employee Handbooks" },
      { icon: ShieldAlert,  label: "Non-Disclosure Agreement Template" },
      { icon: ClipboardList,label: "Staff Code of Conduct Templates", sub: "Tailored to Nigerian Labour Law" },
    ],
  },
  {
    id: "accounting",
    title: "Accounting",
    icon: Calculator,
    color: "#373461",
    items: [
      { icon: BookCopy,    label: "Monthly Bookkeeping" },
      { icon: NotebookPen, label: "Ledger Maintenance" },
      { icon: Wallet,      label: "Payroll & Statutory Deduction" },
    ],
  },
  {
    id: "secretarial",
    title: "Corporate Secretarial",
    icon: FileText,
    color: "#373461",
    items: [
      { icon: FileBadge,  label: "Corporate Structure Alteration" },
      { icon: Stamp,      label: "Corporate Seal" },
    ],
  },
  {
    id: "tax",
    title: "Tax Advisory & Regularization",
    icon: ReceiptText,
    color: "#373461",
    items: [
      { icon: FileCheck2, label: "Tax Clearance Certificate Processing" },
    ],
  },
  {
    id: "banking",
    title: "Corporate Banking",
    icon: Banknote,
    color: "#373461",
    items: [
      { icon: Handshake, label: "Banking Integration & Onboarding" },
      { icon: BadgeDollarSign, label: "Consent-Driven Banking Referrals" },
    ],
  },
  {
    id: "ip",
    title: "Intellectual Property Protection",
    icon: Copyright,
    color: "#373461",
    items: [
      { icon: Award, label: "Trademarks & Patents" },
    ],
  },
  {
    id: "data",
    title: "Data Protection & Governance",
    icon: Lock,
    color: "#373461",
    items: [
      { icon: ShieldAlert, label: "NDPA Compliance Assistance" },
    ],
  },
  {
    id: "export",
    title: "Export Licence",
    icon: Plane,
    color: "#373461",
    items: [
      { icon: FileBadge,  label: "NEPC Registration" },
      { icon: BadgeCheck, label: "Exporter Certificate" },
      { icon: ShieldAlert,label: "NAFDAC Advisory Support" },
    ],
  },
  {
    id: "free-trade",
    title: "Free Trade Enterprise",
    icon: Globe2,
    color: "#373461",
    items: [
      { icon: SearchCheck,  label: "Eligibility Assessment" },
      { icon: FilePlus2,    label: "Documentation Support" },
      { icon: Ticket,       label: "Permit Application" },
      { icon: FileCheck2,   label: "Trade License" },
    ],
  },
  {
    id: "compliance",
    title: "Compliance, License & Regulatory",
    icon: Gavel,
    color: "#373461",
    items: [
      { icon: ScrollText, label: "PENCOM License" },
      { icon: Radio,      label: "NUPRC Permit" },
    ],
  },
  {
    id: "branding",
    title: "Branding",
    icon: Palette,
    color: "#373461",
    items: [
      { icon: Image,     label: "Professional Logo Design" },
      { icon: FileText,  label: "Letterhead Templates" },
      { icon: BookOpen,  label: "Business Development Publication" },
      { icon: CreditCard, label: "Business Card Layout" },
      { icon: Globe,     label: "Custom Corporate Website Design" },
      { icon: Globe2,    label: "Domain Name Registration" },
      { icon: AtSign,    label: "Google Workspace / Microsoft 365 Email Setup", sub: "info@yourcompany.ng" },
    ],
  },
  {
    id: "digital-marketing",
    title: "Digital Marketing",
    icon: Megaphone,
    color: "#373461",
    items: [
      { icon: Share2,    label: "Social Media Marketing" },
      { icon: BadgeDollarSign, label: "Paid Advertising" },
      { icon: SearchCheck, label: "Search Engine Marketing" },
      { icon: PenTool,   label: "Search Engine Optimization" },
      { icon: MailPlus,  label: "Email Marketing" },
      { icon: BookOpen,  label: "Content Marketing" },
    ],
  },  
];

/* ─── Single category column (used in mega-menu desktop view) ───────────── */
function CategoryColumn({ category }) {
  const Icon = category.icon;
  return (
    <div className="min-w-55">
      <div className="mb-3 flex items-center gap-2">
        <span
          className="flex h-7 w-7 items-center justify-center rounded-lg"
          style={{ background: category.color + "18" }}
        >
          <Icon size={14} style={{ color: category.color }} />
        </span>
        <p className="text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/70">
          {category.title}
        </p>
      </div>
      <ul className="space-y-0.5">
        {category.items.map((item) => {
          const ItemIcon = item.icon;
          return (
            <li key={item.label}>
              <a
                href={"/services#" + category.id}
                className="group/item flex items-start gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-[#373461]/6"
              >
                <ItemIcon size={13} className="mt-0.5 shrink-0 text-[#0A1F1C]/35 group-hover/item:text-[#373461]" />
                <span className="min-w-0">
                  <span className="block text-[13px] leading-snug text-[#0A1F1C]/75 group-hover/item:text-[#373461]">
                    {item.label}
                  </span>
                  {item.sub && (
                    <span className="block text-[11px] text-[#0A1F1C]/35">{item.sub}</span>
                  )}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ─── Accordion category (used in mobile / compact list view) ──────────── */
function CategoryAccordion({ category, isOpen, onToggle }) {
  const Icon = category.icon;
  return (
    <div className="border-b border-[#0A1F1C]/6 last:border-0">
      <button
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 py-4 text-left"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: category.color + "15" }}>
            <Icon size={16} style={{ color: category.color }} />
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
            {category.items.map((item) => {
              const ItemIcon = item.icon;
              return (
                <li key={item.label}>
                  <a
                    href={"/services#" + category.id}
                    className="flex items-start gap-2.5 rounded-lg px-2 py-2 text-[13px] text-[#0A1F1C]/65 hover:bg-[#373461]/5 hover:text-[#373461]"
                  >
                    <ItemIcon size={13} className="mt-0.5 shrink-0" style={{ color: category.color }} />
                    <span>
                      {item.label}
                      {item.sub && <span className="block text-[11px] text-[#0A1F1C]/35">{item.sub}</span>}
                    </span>
                  </a>
                </li>
              );
            })}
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
export default function ServicesDropdownPanel({ onClose, standalone = false }) {
  const [query, setQuery] = useState("");
  const [openIds, setOpenIds] = useState({ branding: true }); // first open by default on mobile
  const panelRef = useRef(null);

  const filtered = SERVICE_CATEGORIES
    .map((cat) => ({
      ...cat,
      items: cat.items.filter((i) =>
        (cat.title + " " + i.label).toLowerCase().includes(query.toLowerCase())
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
    <div
      ref={panelRef}
      onMouseLeave={onClose}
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
          placeholder="Search all 50+ services…"
          className="flex-1 bg-transparent text-[14px] text-[#0A1F1C] placeholder:text-[#0A1F1C]/35 outline-none"
        />
        <span className="hidden shrink-0 rounded-full bg-[#373461]/8 px-2.5 py-0.5 text-[11px] font-bold text-[#373461] sm:block">
          {SERVICE_CATEGORIES.length} categories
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
    </div>
  );
}
