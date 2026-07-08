import { Head, Link } from "@inertiajs/react";
import React, { useState } from "react";
import {
  Check, X, ArrowRight, Phone, Menu, X as Close,
  FileText, Building2, Shield, Globe2, Palette, Monitor,
  Briefcase, BookOpen, Clock, Star, Zap, ChevronDown,
  BadgeCheck, ShieldCheck, Award, Sparkles, Users,
  Receipt, LayoutGrid, Mail, CreditCard, Stamp, FolderOpen,
  Wallet, Headphones, Calendar, Plane, Megaphone, Lock,
} from "lucide-react";
import ScrollMeter from "@/components/ui/scroll-meter";
import Header3 from "@/components/ui/header-3";
import CTAFooter from "@/components/ui/cta-footer";

/**
 * Formation — Packages Page
 * Three formation packages from FORMATION_PACKAGES.docx
 * + full feature matrix + custom add-on marketplace + CTA
 */

/* ══════════════════════════════════════════════════════════
   PACKAGE DATA
══════════════════════════════════════════════════════════ */
const PACKAGES = [
  {
    id: "starter",
    number: "01",
    name: "Starter",
    tagline: "Launch legally, fast.",
    price: "₦45,000",
    priceAnnual: "₦36,000",
    billing: "one-time",
    turnaround: "2–5 working days",
    color: "#373461",
    featured: false,
    bestFor: "First-time entrepreneurs, freelancers, sole proprietors and small businesses looking for a simple and affordable way to establish their business legally.",
    description:
      "If your goal is to officially register your business and begin operating quickly, this package provides all the essentials required to establish your business identity — from name reservation to your CAC certificate and TIN number.",
    features: [
      { label: "Business Registration",       icon: FileText    },
      { label: "Name Reservation",            icon: Shield      },
      { label: "CAC Registration Processing", icon: Building2   },
      { label: "Certificate of Registration", icon: Award       },
      { label: "Status Report",               icon: LayoutGrid  },
      { label: "TIN Registration",            icon: Receipt     },
      { label: "Free Business Consultation",  icon: Users       },
    ],
    photo: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80",
    cta: "Register my business",
  },
  {
    id: "growth",
    number: "02",
    name: "Growth",
    tagline: "Incorporate with full credibility.",
    price: "₦120,000",
    priceAnnual: "₦96,000",
    billing: "one-time",
    turnaround: "5–7 working days",
    color: "#373461",
    featured: true,
    bestFor: "Startups, SMEs and businesses seeking a stronger corporate structure, enhanced credibility and brand protection.",
    description:
      "Everything in the Starter package, plus full company incorporation with a Memorandum & Articles of Association, RC Number, VAT registration, trademark protection, corporate seal, and a bank-ready KYC document folder — everything your company needs to open a corporate bank account on day one.",
    features: [
      { label: "Company Registration",                      icon: Building2   },
      { label: "Name Reservation",                          icon: Shield      },
      { label: "Memorandum & Articles of Association (MEMART)", icon: FileText },
      { label: "Share Capital Registration",                icon: CreditCard  },
      { label: "RC Number",                                 icon: BadgeCheck  },
      { label: "TIN Registration",                          icon: Receipt     },
      { label: "VAT Registration",                          icon: Receipt     },
      { label: "Trademark Registration (One Class)",        icon: Award       },
      { label: "Corporate Seal",                            icon: Stamp       },
      { label: "Corporate Email Setup",                     icon: Mail        },
      { label: "Bank-Ready KYC Folder",                     icon: FolderOpen  },
    ],
    photo: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=900&q=80",
    cta: "Incorporate now",
  },
  {
    id: "launch",
    number: "03",
    name: "Launch",
    tagline: "Incorporated, branded, and live from day one.",
    price: "₦280,000",
    priceAnnual: "₦224,000",
    billing: "one-time",
    turnaround: "7–14 working days",
    color: "#373461",
    featured: false,
    bestFor: "Businesses that want to launch fully prepared with a professional identity, digital presence and operational support from day one.",
    description:
      "Formation's most comprehensive package combines company registration with branding, digital setup and workspace solutions — so you can focus entirely on growing your business from the moment your certificate arrives. You'll have a registered address, a live website, a professional brand identity, and a corporate email address, all configured and ready before you open your doors.",
    features: [
      { label: "Company Registration",              icon: Building2   },
      { label: "TIN & VAT Registration",            icon: Receipt     },
      { label: "Trademark Registration (One Class)",icon: Award       },
      { label: "Registered Business Address (12 months)", icon: Globe2 },
      { label: "Virtual Office Address",            icon: Briefcase   },
      { label: "Domain Registration",               icon: Globe2      },
      { label: "Corporate Email Setup",             icon: Mail        },
      { label: "Professional Logo Design",          icon: Palette     },
      { label: "Brand Identity Kit",               icon: Sparkles    },
      { label: "Business Website",                  icon: Monitor     },
      { label: "Bank-Ready KYC Folder",             icon: FolderOpen  },
    ],
    photo: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=80",
    cta: "Get the full launch",
  },
];

/* ══════════════════════════════════════════════════════════
   FULL FEATURE COMPARISON MATRIX
  Columns: Starter | Growth | Launch
══════════════════════════════════════════════════════════ */
const COMPARE_GROUPS = [
  {
    heading: "Business Formation",
    rows: [
      { label: "Business / Company Name Search",           starter: true,   growth: true,   launch: true   },
      { label: "Name Reservation (60 days)",               starter: true,   growth: true,   launch: true   },
      { label: "CAC Registration Processing",              starter: true,   growth: true,   launch: true   },
      { label: "Certificate of Registration",              starter: true,   growth: true,   launch: true   },
      { label: "Business Name (Sole Trader / Partnership)",starter: true,   growth: false,  launch: false  },
      { label: "Private Limited Company (RC Number)",      starter: false,  growth: true,   launch: true   },
      { label: "Memorandum & Articles of Association",     starter: false,  growth: true,   launch: true   },
      { label: "Share Capital Registration",               starter: false,  growth: true,   launch: true   },
      { label: "Status Report",                            starter: true,   growth: true,   launch: true   },
    ],
  },
  {
    heading: "Tax & Compliance",
    rows: [
      { label: "TIN Registration",                         starter: true,   growth: true,   launch: true   },
      { label: "VAT Registration",                         starter: false,  growth: true,   launch: true   },
      { label: "Trademark Registration (One Class)",       starter: false,  growth: true,   launch: true   },
    ],
  },
  {
    heading: "Corporate Identity",
    rows: [
      { label: "Corporate Seal",                           starter: false,  growth: true,   launch: true   },
      { label: "Corporate Email Setup",                    starter: false,  growth: true,   launch: true   },
      { label: "Bank-Ready KYC Folder",                    starter: false,  growth: true,   launch: true   },
    ],
  },
  {
    heading: "Address & Office",
    rows: [
      { label: "Virtual Office Address",                   starter: false,  growth: false,  launch: true   },
      { label: "Registered Business Address (12 months)",  starter: false,  growth: false,  launch: true   },
    ],
  },
  {
    heading: "Brand & Digital",
    rows: [
      { label: "Domain Name Registration",                 starter: false,  growth: false,  launch: true   },
      { label: "Professional Logo Design",                 starter: false,  growth: false,  launch: true   },
      { label: "Brand Identity Kit",                      starter: false,  growth: false,  launch: true   },
      { label: "Business Website (up to 8 pages)",         starter: false,  growth: false,  launch: true   },
    ],
  },
  {
    heading: "Advisory & Support",
    rows: [
      { label: "Free Business Consultation",               starter: true,   growth: true,   launch: true   },
      { label: "Post-registration compliance brief",       starter: true,   growth: true,   launch: true   },
      { label: "Lifetime customer support",                starter: true,   growth: true,   launch: true   },
    ],
  },
];

/* ══════════════════════════════════════════════════════════
   ADD-ON SERVICES MARKETPLACE
══════════════════════════════════════════════════════════ */
const ADDONS = [
  { icon: BookOpen,    label: "Bookkeeping",           color: "#373461" },
  { icon: Wallet,      label: "Payroll",               color: "#373461" },
  { icon: Headphones,  label: "Virtual Assistant",     color: "#373461" },
  { icon: Phone,       label: "Call Answering",        color: "#373461" },
  { icon: Calendar,    label: "Annual Compliance",     color: "#373461" },
  { icon: Plane,       label: "Export Licence",        color: "#373461" },
  { icon: Globe2,      label: "Free Trade Enterprise", color: "#373461" },
  { icon: Megaphone,   label: "Digital Marketing",     color: "#5B3A8E" },
  { icon: Lock,        label: "NDPA Compliance",       color: "#B3401F" },
  { icon: Globe2,      label: "Virtual Address",       color: "#0B6E4F" },
  { icon: Award,       label: "Extra Trademark Class", color: "#D4A954" },
  { icon: Receipt,     label: "Tax Advisory",          color: "#7B2D8B" },
  { icon: Building2,   label: "Annual Returns Filing", color: "#1A3A5C" },
  { icon: Monitor,     label: "Website Upgrade",       color: "#C07A16" },
];

/* ══════════════════════════════════════════════════════════
   SMALL COMPONENTS
══════════════════════════════════════════════════════════ */
function SectionEyebrow({ light, label }) {
  return (
    <div className="flex items-center justify-center max-w-full gap-2 mb-4">
      <span className="h-px w-8 bg-gray-300" />
      <span className="text-xs font-semibold uppercase text-gray-300 tracking-widest">
        {label}
      </span>
      <span className="h-px w-8 bg-gray-300" />
    </div>
  );
}

function CellTick({ value, color }) {
  if (value === true)
    return <Check size={16} strokeWidth={2.5} className="mx-auto" style={{ color: "#ffffff" }} />;
  return <X size={15} strokeWidth={2} className="mx-auto text-white/18" />;
}

/* ══════════════════════════════════════════════════════════
   PACKAGE CARD
══════════════════════════════════════════════════════════ */
function PackageCard({ pkg, billing }) {
  const isFeatured = pkg.featured;
  const showAnnual = billing === "annual";
  const displayPrice = showAnnual ? pkg.priceAnnual : pkg.price;

  return (
    <div
      className="relative flex flex-col overflow-hidden rounded-3xl transition-all duration-300 hover:-translate-y-1"
      style={{
        background: isFeatured ? "#373461" : "#FFFFFF",
        border: isFeatured ? "none" : `1px solid rgba(10,31,28,0.09)`,
        boxShadow: isFeatured
          ? "0 24px 64px rgba(10,31,28,0.35)"
          : "0 4px 24px rgba(10,31,28,0.06)",
      }}
    >
      {/* Photo banner */}
      <div className="relative h-44 overflow-hidden">
        <img
          src={pkg.photo}
          alt={pkg.name}
          className="h-full w-full object-cover"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: isFeatured
              ? "linear-gradient(to top, #373461 0%, rgba(10,31,28,0.3) 60%, transparent 100%)"
              : `linear-gradient(to top, ${pkg.color}CC 0%, transparent 60%)`,
          }}
        />
        {/* Package number watermark */}
        <span
          className="absolute bottom-4 left-5 font-serif text-5xl font-bold leading-none select-none"
          style={{ color: "rgba(255,255,255,0.12)" }}
        >
          {pkg.number}
        </span>
        {/* Most popular badge */}
        {isFeatured && (
          <span className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-[#D4A954] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#373461]">
            <Star size={10} className="fill-current" /> Most popular
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-7">
        {/* Header */}
        <div className="mb-5">
          <p
            className="text-[11px] font-bold uppercase tracking-widest mb-1"
            style={{ color: isFeatured ? "#999999" : pkg.color + "99" }}
          >
            Package {pkg.number}
          </p>
          <h3
            className="font-serif text-2xl font-semibold leading-tight"
            style={{ color: isFeatured ? "#ffffff" : "#373461" }}
          >
            {pkg.name}
          </h3>
          <p
            className="mt-0.5 text-[14px] italic"
            style={{ color: isFeatured ? "rgba(255,255,255,0.50)" : "rgba(10,31,28,0.50)" }}
          >
            {pkg.tagline}
          </p>
        </div>

        {/* Price */}
        <div className="mb-5 flex items-end gap-2">
          <span
            className="font-serif text-4xl font-bold leading-none"
            style={{ color: isFeatured ? "#ffffff" : "#373461" }}
          >
            {displayPrice}
          </span>
          <div className="mb-1">
            <p className="text-[11px]" style={{ color: isFeatured ? "rgba(255,255,255,0.35)" : "rgba(10,31,28,0.35)" }}>
              {pkg.billing}
            </p>
            {showAnnual && (
              <p className="text-[11px]" style={{ color: pkg.color }}>20% annual saving</p>
            )}
          </div>
        </div>

        {/* Turnaround */}
        <div
          className="mb-5 flex items-center gap-2 rounded-xl px-3.5 py-2"
          style={{ background: pkg.color + (isFeatured ? "22" : "10") }}
        >
          <Clock size={13} style={{ color: pkg.color }} />
          <span className="text-[12px] font-semibold" style={{ color: pkg.color }}>
            Est. turnaround: {pkg.turnaround}
          </span>
        </div>

        {/* Best for */}
        <div className="mb-5">
          <p
            className="mb-1.5 text-[11px] font-bold uppercase tracking-wider"
            style={{ color: isFeatured ? "rgba(255,255,255,0.30)" : "rgba(10,31,28,0.30)" }}
          >
            Best for
          </p>
          <p
            className="text-[13px] leading-relaxed"
            style={{ color: isFeatured ? "rgba(255,255,255,0.60)" : "rgba(10,31,28,0.60)" }}
          >
            {pkg.bestFor}
          </p>
        </div>

        {/* Features list */}
        <div className="mb-6 flex-1">
          <p
            className="mb-3 text-[11px] font-bold uppercase tracking-wider"
            style={{ color: isFeatured ? "rgba(255,255,255,0.30)" : "rgba(10,31,28,0.30)" }}
          >
            What's included
          </p>
          <ul className="space-y-2.5">
            {pkg.features.map((feat) => {
              const Icon = feat.icon;
              return (
                <li key={feat.label} className="flex items-center gap-2.5">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
                    style={{ background: pkg.color + (isFeatured ? "25" : "12") }}
                  >
                    <Icon size={13} style={{ color: isFeatured ? pkg.color === "#D4A954" ? "#373461" : "#ffffff" : pkg.color }} />
                  </span>
                  <span
                    className="text-[13px] leading-snug"
                    style={{ color: isFeatured ? "rgba(255,255,255,0.75)" : "rgba(10,31,28,0.70)" }}
                  >
                    {feat.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* CTA */}
        <button
          className="flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-[15px] font-semibold transition-all hover:opacity-90 active:scale-[0.98]"
          style={
            isFeatured
              ? { background: "transparent", color: "#ffffff", borderRadius: "1.5rem", border: "1px solid #ffffff" }
              : pkg.id === "launch"
              ? { background: "#373461", color: "#ffffff" }
              : { background: pkg.color, color: "#ffffff" }
          }
        >
          {pkg.cta}
          <ArrowRight size={15} />
        </button>
        <p
          className="mt-2.5 text-center text-[11px]"
          style={{ color: isFeatured ? "rgba(255,255,255,0.25)" : "rgba(10,31,28,0.30)" }}
        >
          All CAC statutory fees included · No hidden charges
        </p>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════ */
export default function PackagesPage() {
  const [mobileMenu, setMobileMenu] = useState(false);
  const [billing, setBilling] = useState("onetime");
  const [compareOpen, setCompareOpen] = useState(false);
  const [selectedAddons, setSelectedAddons] = useState([]);

  function toggleAddon(label) {
    setSelectedAddons((prev) =>
      prev.includes(label) ? prev.filter((a) => a !== label) : [...prev, label]
    );
  }

  return (
    <>

        <Head title="Business Packages - DAS Formation">
            <link rel="preconnect" href="https://fonts.bunny.net" />
            <link
                href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
                rel="stylesheet"
            />
        </Head>
        <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&display=swap');
    
        * {
            font-family: 'Poppins', sans-serif;
        }
    `}</style>

        <div className="font-sans antialiased bg-white">

            <ScrollMeter containerRef={null} />
            <Header3 />

    

     
      <section className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <div className="mb-8 text-center">
          <SectionEyebrow label="Choose your package" />
          <h2 className="font-serif text-3xl font-semibold text-[#373461] sm:text-4xl">
            One price. Everything included.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[15px] text-[#373461]/55">
            Every Formation package includes all CAC statutory fees, courier delivery of your documents, and free lifetime customer support — no surprises, no add-ons you didn't agree to.
          </p>
          <div className="mt-10 inline-flex items-center gap-1 rounded-full border border-gray-300/30 shadow-sm bg-white p-1">
            {[["onetime", "Pay once"], ["annual", "Annual — save 20%"]].map(([val, lbl]) => (
              <button
                key={val}
                onClick={() => setBilling(val)}
                className="rounded-full px-5 py-2.5 text-[14px] font-semibold transition-all duration-200"
                style={{
                  background: billing === val ? "#373461" : "transparent",
                  color: billing === val ? "#ffffff" : "#37346150",
                }}
              >
                {lbl}
                {val === "annual" && billing !== "annual" && (
                  <span className="ml-2 rounded-full bg-[#373461]/20 px-2 py-0.5 text-[10px] font-bold text-[#373461]">–20%</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Billing toggle */}
          

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {PACKAGES.map((pkg) => (
            <PackageCard key={pkg.id} pkg={pkg} billing={billing} />
          ))}
        </div>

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
          FULL FEATURE COMPARISON
      ════════════════════════════ */}
      <section id="comparison" className="bg-linear-to-r from-[#272544] to-[#111025]">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
          <SectionEyebrow light label="Compare packages" />
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-serif text-3xl font-semibold text-white sm:text-4xl">
                Full feature comparison
              </h2>
              <p className="mt-2 max-w-xl text-[15px] text-white/50">
                Every included feature across all three packages — grouped by category.
              </p>
            </div>
            <button
              onClick={() => setCompareOpen(v => !v)}
              className="flex shrink-0 items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-[13px] font-semibold text-white/65 transition-all hover:border-white/30 hover:text-white"
            >
              <ChevronDown size={15} className="transition-transform duration-300"
                style={{ transform: compareOpen ? "rotate(180deg)" : "rotate(0)" }} />
              {compareOpen ? "Collapse" : "Expand"} full table
            </button>
          </div>

          {/* Always-visible header */}
          <div className="overflow-x-auto rounded-t-2xl border border-white/8">
            <div className="grid min-w-[560px] grid-cols-[1.6fr_repeat(3,_1fr)] border-b border-white/8 bg-white/4">
              <div className="px-5 py-4" />
              {PACKAGES.map((pkg) => (
                <div key={pkg.id} className="border-l border-white/8 px-4 py-4 text-center">
                  <p className="font-serif text-[15px] font-semibold text-white">{pkg.name}</p>
                  <p className="mt-0.5 text-[12px] font-semibold" style={{ color: pkg.color === "#373461" ? "#D4A954" : pkg.color }}>
                    {billing === "annual" ? pkg.priceAnnual : pkg.price}
                  </p>
                  {pkg.featured && (
                    <span className="mt-1.5 inline-block rounded-full bg-[#D4A954] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#373461]">
                      Popular
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Collapsible rows */}
            <div style={{ display: "grid", gridTemplateRows: compareOpen ? "1fr" : "0fr", transition: "grid-template-rows 0.4s ease" }}>
              <div style={{ overflow: "hidden" }}>
                <div className="min-w-[560px]">
                  {COMPARE_GROUPS.map((group, gi) => (
                    <div key={group.heading}>
                      {/* Group heading */}
                      <div className="grid grid-cols-[1.6fr_repeat(3,_1fr)] border-b border-white/5 bg-white/3">
                        <div className="px-5 py-3">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-white/35">{group.heading}</p>
                        </div>
                        {PACKAGES.map((pkg) => (
                          <div key={pkg.id} className="border-l border-white/5 px-4 py-3"
                            style={{ background: pkg.featured ? "rgba(212,169,84,0.04)" : "transparent" }} />
                        ))}
                      </div>
                      {/* Feature rows */}
                      {group.rows.map((row, ri) => (
                        <div
                          key={row.label}
                          className="grid grid-cols-[1.6fr_repeat(3,_1fr)] border-b border-white/4 last:border-0"
                          style={{ background: ri % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)" }}
                        >
                          <div className="px-5 py-3 text-[13px] text-white/60">{row.label}</div>
                          {[row.starter, row.growth, row.launch].map((val, ci) => (
                            <div key={ci} className="flex items-center justify-center border-l border-white/4 px-4 py-3"
                              style={{ background: PACKAGES[ci].featured ? "rgba(212,169,84,0.04)" : "transparent" }}>
                              <CellTick value={val} color={PACKAGES[ci].featured ? "#D4A954" : PACKAGES[ci].color} />
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Table footer */}
            <div className="grid min-w-[560px] grid-cols-[1.6fr_repeat(3,_1fr)] border-t border-white/8 bg-white/3">
              <div className="px-5 py-4 text-[12px] font-semibold text-white/30">All fees included</div>
              {PACKAGES.map((pkg) => (
                <div key={pkg.id} className="flex items-center justify-center border-l border-white/8 px-4 py-4">
                  <button
                    className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-semibold transition-all hover:scale-105"
                    style={
                      pkg.featured
                        ? { background: "#D4A954", color: "#373461" }
                        : { border: `1px solid ${pkg.color}50`, color: pkg.color === "#373461" ? "#D4A954" : pkg.color }
                    }
                  >
                    {pkg.cta} <ArrowRight size={11} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {!compareOpen && (
            <p className="mt-3 text-center text-[12px] text-white/25">
              Click "Expand full table" to compare all {COMPARE_GROUPS.reduce((a, g) => a + g.rows.length, 0)} features across the three packages.
            </p>
          )}
        </div>
      </section>

      {/* ════════════════════════════
          CUSTOM ADD-ONS MARKETPLACE
      ════════════════════════════ */}
      <section className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <SectionEyebrow label="Services marketplace" />
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-3xl font-semibold text-[#373461] sm:text-4xl">
              Need something more?
            </h2>
            <p className="mt-2 max-w-xl text-[15px] text-[#373461]/55">
              Every business is different. Customise your package by adding any of the services below — our team will build a bespoke quote tailored to your exact needs.
            </p>
          </div>
          {selectedAddons.length > 0 && (
            <div className="shrink-0 flex items-center gap-3">
              <span className="rounded-full bg-[#0B6E4F]/10 px-3 py-1 text-[13px] font-semibold text-[#0B6E4F]">
                {selectedAddons.length} selected
              </span>
              <a
                href="#"
                className="flex items-center gap-1.5 rounded-full bg-[#0B6E4F] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#09573F]"
              >
                Get custom quote <ArrowRight size={13} />
              </a>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          {ADDONS.map((addon) => {
            const Icon = addon.icon;
            const isSelected = selectedAddons.includes(addon.label);
            return (
              <button
                key={addon.label}
                onClick={() => toggleAddon(addon.label)}
                className="flex items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-semibold transition-all duration-150"
                style={{
                  background: isSelected ? addon.color + "12" : "#FFFFFF",
                  borderColor: isSelected ? addon.color : "rgba(10,31,28,0.10)",
                  color: isSelected ? addon.color : "rgba(10,31,28,0.65)",
                  boxShadow: isSelected ? `0 0 0 1px ${addon.color}` : "0 1px 4px rgba(10,31,28,0.06)",
                }}
              >
                <Icon size={14} style={{ color: isSelected ? addon.color : "rgba(10,31,28,0.35)" }} />
                {addon.label}
                {isSelected && <Check size={12} strokeWidth={2.5} style={{ color: addon.color }} />}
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
                <p className="mt-0.5 text-[13px] text-[#373461]/55">
                  {selectedAddons.join(" · ")}
                </p>
              </div>
              <a
                href="#"
                className="shrink-0 flex items-center gap-2 rounded-full bg-[#0B6E4F] px-6 py-3 text-[14px] font-semibold text-white transition hover:bg-[#09573F]"
              >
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
          FAQ STRIP
      ════════════════════════════ */}
      <section className="relative overflow-hidden bg-linear-to-r from-gray-900 to-gray-600">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-25 -bottom-80 h-[420px] w-[420px] rounded-full opacity-[0.08]"
          style={{
            background:
              "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 -top-30 h-[420px] w-[420px] rounded-full opacity-[0.08]"
          style={{
            background:
              "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
          }}
        />
        <div className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
          <SectionEyebrow light label="Common questions" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                q: "Are all CAC fees included?",
                a: "Yes. Every Formation package includes all statutory CAC filing fees, government charges, and courier delivery costs. The price you see is the price you pay.",
              },
              {
                q: "Can I upgrade my package later?",
                a: "Absolutely. Starter clients can upgrade to Growth or Launch at any time — you'll only pay the difference. Our team handles the additional filings on your behalf.",
              },
              {
                q: "What documents do I need to provide?",
                a: "A valid government-issued ID (National ID, international passport, or driver's licence) and a recent utility bill for each director. For company registrations, we'll guide you through everything.",
              },
              {
                q: "How do I receive my documents?",
                a: "Scanned copies are emailed immediately upon CAC approval. Original certificates are couriered to your specified address within 3–5 working days of issuance.",
              },
              {
                q: "What happens if my application is rejected by the CAC?",
                a: "We refile at no additional charge in the event of a rejection due to name conflict or documentation issues. Our compliance rate is above 98%.",
              },
              {
                q: "Do you offer ongoing compliance support?",
                a: "Yes — annual returns filing, change of directors, CAMA 2020 audits, and regulatory filings are all available as add-ons or through our Growth and Launch retainer plans.",
              },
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