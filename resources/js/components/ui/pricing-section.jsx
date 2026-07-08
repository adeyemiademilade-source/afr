import React, { useState, useRef } from "react";
import {
  Check,
  X,
  Minus,
  Zap,
  Star,
  Shield,
  Building2,
  Headphones,
  FileText,
  Globe2,
  ChevronDown,
  ArrowRight,
  Sparkles,
  BadgeCheck,
  HelpCircle,
  Phone,
  Info,
  Menu, X as Close,
  Palette, Monitor,
  Briefcase, BookOpen, Clock,
  ShieldCheck, Award, Users,
  Receipt, LayoutGrid, Mail, CreditCard, Stamp, FolderOpen,
  Wallet, Calendar, Plane, Megaphone, Lock,
} from "lucide-react";

/**
 * Formation — Comprehensive Pricing Compare Section
 * Cream bg (#F7F5F0) — correct alternation after dark BrandingSection
 * Plans: Starter · Growth · Enterprise
 * Annual / Monthly toggle · Full feature matrix · FAQ accordion
 */

/* ─── Billing toggle ────────────────────────────────────────────────── */
const BILLING = ["Monthly", "Annually"];
const ANNUAL_SAVING = 20; // %

/* ─── Plans ─────────────────────────────────────────────────────────── */
const PLANS = [
  {
    id: "starter",
    name: "Starter",
    tagline: "Business Name Registration",
    icon: FileText,
    color: "#0A1F1C",
    accent: "#373461",
    priceMonthly: 15000,
    priceAnnually: 12000,
    cta: "Register my business",
    ctaStyle: "outline",
    badge: null,
    description:
      "Everything a sole trader or new entrepreneur needs to establish a legally recognised business name with the CAC.",
    highlight: [
      "Business name search & reservation",
      "CAC certificate of registration",
      "Scanned & courier-delivered documents",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "Private Limited Company",
    icon: Building2,
    color: "#373461",
    accent: "#D4A954",
    priceMonthly: 65000,
    priceAnnually: 52000,
    cta: "Incorporate now",
    ctaStyle: "solid",
    badge: "Most Popular",
    description:
      "The complete incorporation package for SMEs seeking limited liability status, a prestigious address, and a managed compliance calendar.",
    highlight: [
      "Private Limited Company (RC Number)",
      "Ikoyi or Maitama registered address",
      "Annual returns & compliance reminders",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    tagline: "Full Corporate Suite",
    icon: Sparkles,
    color: "#0A1F1C",
    accent: "#373461",
    priceMonthly: 130000,
    priceAnnually: 104000,
    cta: "Talk to an advisor",
    ctaStyle: "gold",
    badge: "Best Value",
    description:
      "End-to-end corporate infrastructure for scaling businesses — formation, address, branding, compliance, and dedicated advisory in one retainer.",
    highlight: [
      "Everything in Growth",
      "Logo + website + brochure bundle",
      "Dedicated named corporate advisor",
    ],
  },
];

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

/* ─── Feature matrix ─────────────────────────────────────────────────
   Cell values:
     true        → green check
     false       → red cross
     null        → dash (not applicable)
     string      → literal value text
─────────────────────────────────────────────────────────────────────── */
const FEATURE_GROUPS = [
  {
    id: "formation",
    label: "Business Formation",
    icon: FileText,
    rows: [
      { label: "Business name availability search",      starter: true,         growth: true,         enterprise: true         },
      { label: "CAC business name registration",         starter: true,         growth: true,         enterprise: true         },
      { label: "Private Limited Company incorporation",  starter: false,        growth: true,         enterprise: true         },
      { label: "Memorandum & Articles of Association",   starter: false,        growth: true,         enterprise: true         },
      { label: "Company seal & statutory registers",     starter: false,        growth: true,         enterprise: true         },
      { label: "Share allotment & director filings",     starter: false,        growth: true,         enterprise: true         },
      { label: "Tax Identification Number (TIN)",        starter: false,        growth: true,         enterprise: true         },
      { label: "SCUML / FIRS registration",              starter: false,        growth: false,        enterprise: true         },
      { label: "Courier delivery of all documents",      starter: true,         growth: true,         enterprise: true         },
      { label: "Digital document vault access",          starter: "90 days",    growth: "2 years",    enterprise: "Lifetime"   },
    ],
  },
  {
    id: "address",
    label: "Virtual Address & Mail",
    icon: Building2,
    rows: [
      { label: "Registered office address",              starter: false,        growth: true,         enterprise: true         },
      { label: "Available cities",                       starter: null,         growth: "3 cities",   enterprise: "5 cities"   },
      { label: "Mail scanning & email forwarding",       starter: false,        growth: true,         enterprise: true         },
      { label: "Same-day mail notification",             starter: false,        growth: true,         enterprise: true         },
      { label: "Physical mail forwarding",               starter: false,        growth: "Quarterly",  enterprise: "Monthly"    },
      { label: "WhatsApp mail alerts",                   starter: false,        growth: true,         enterprise: true         },
      { label: "Parcel receipt & storage",               starter: false,        growth: false,        enterprise: true         },
      { label: "Meeting room access",                    starter: false,        growth: "2 hrs/month",enterprise: "8 hrs/month"},
    ],
  },
  {
    id: "branding",
    label: "Branding & Digital",
    icon: Star,
    rows: [
      { label: "Logo design (concepts)",                 starter: false,        growth: false,        enterprise: "3 concepts" },
      { label: "Brand colour & typography guide",        starter: false,        growth: false,        enterprise: true         },
      { label: "Business website (pages)",               starter: false,        growth: false,        enterprise: "Up to 8"    },
      { label: "Business development brochure",          starter: false,        growth: false,        enterprise: true         },
      { label: "Business card design",                   starter: false,        growth: false,        enterprise: true         },
      { label: "Social media profile setup",             starter: false,        growth: false,        enterprise: true         },
      { label: "Google Business Profile setup",          starter: false,        growth: true,         enterprise: true         },
    ],
  },
  {
    id: "compliance",
    label: "Compliance & Filings",
    icon: Shield,
    rows: [
      { label: "Annual returns filing (CAC)",            starter: false,        growth: true,         enterprise: true         },
      { label: "Compliance calendar & reminders",        starter: false,        growth: true,         enterprise: true         },
      { label: "Change of director / address filings",   starter: false,        growth: "1/year",     enterprise: "Unlimited"  },
      { label: "Board resolution drafting",              starter: false,        growth: false,        enterprise: true         },
      { label: "Regulatory update notifications",        starter: false,        growth: true,         enterprise: true         },
      { label: "CAMA 2020 compliance audit",             starter: false,        growth: false,        enterprise: "Annual"     },
    ],
  },
  {
    id: "support",
    label: "Advisory & Support",
    icon: Headphones,
    rows: [
      { label: "Email support",                          starter: true,         growth: true,         enterprise: true         },
      { label: "Support response time",                  starter: "48 hours",   growth: "24 hours",   enterprise: "4 hours"    },
      { label: "WhatsApp support",                       starter: false,        growth: true,         enterprise: true         },
      { label: "Dedicated named advisor",                starter: false,        growth: false,        enterprise: true         },
      { label: "Quarterly business review call",         starter: false,        growth: false,        enterprise: true         },
      { label: "Entity restructuring consultation",      starter: false,        growth: false,        enterprise: true         },
      { label: "Investor-readiness advisory",            starter: false,        growth: false,        enterprise: true         },
      { label: "Free lifetime support",                  starter: true,         growth: true,         enterprise: true         },
    ],
  },
];

/* ─── FAQ data ──────────────────────────────────────────────────────── */
const FAQS = [
  {
    q: "Can I upgrade from Starter to Growth after registering?",
    a: "Yes — you can upgrade at any time. Your existing business name registration remains valid, and our team will handle the additional CAC filings required to convert to a Private Limited Company. The upgrade fee is the difference between plans, pro-rated for the current billing period.",
  },
  {
    q: "Are the prices listed one-time fees or recurring subscriptions?",
    a: "Formation and branding services (Starter, logo, website, brochure) are one-time fees. The Growth and Enterprise plans include ongoing services — registered address, compliance management, and advisory — which recur monthly or annually. The monthly price shown reflects the per-month cost; annual billing provides a 20% discount.",
  },
  {
    q: "What happens to my registered address if I cancel?",
    a: "We provide 60 days notice before any address service is discontinued. During this period, you can migrate your registered office address to another provider or a physical premises. We handle the CAC change-of-address filing on your behalf at no additional cost.",
  },
  {
    q: "Does Formation handle CAC rejections or additional queries?",
    a: "All plans include resubmission handling at no additional charge. Our agents monitor every filing status in real time and respond to CAC queries within 24 hours. In the rare event of a CAC rejection due to name conflict or documentation issues, we resolve and resubmit within 2 working days.",
  },
  {
    q: "Is there a setup fee or hidden charges?",
    a: "None. The prices listed are all-inclusive of CAC statutory fees, our professional service fee, document courier costs, and VAT. You will never receive an unexpected invoice from Formation. Government fees and third-party regulatory fees (FIRS, NAFDAC, etc.) for add-on services are itemised transparently before checkout.",
  },
];

/* ─── Helpers ────────────────────────────────────────────────────────── */
function fmt(n) {
  return "₦" + n.toLocaleString("en-NG");
}

function CellIcon({ value }) {
  if (value === true)
    return <Check size={17} strokeWidth={2.5} className="text-[#373461]" />;
  if (value === false)
    return <X size={16} strokeWidth={2} className="text-[#0A1F1C]/20" />;
  if (value === null)
    return <Minus size={14} strokeWidth={2} className="text-[#0A1F1C]/15" />;
  return (
    <span className="text-[13px] font-medium text-[#0A1F1C]/75">{value}</span>
  );
}

function PlanBadge({ text, accent }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide"
      style={{ background: accent + "22", color: accent }}
    >
      <Star size={10} className="fill-current" />
      {text}
    </span>
  );
}

/* ─── FAQ item ──────────────────────────────────────────────────────── */
function FAQItem({ faq, index }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-[#0A1F1C]/8 last:border-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start justify-between gap-4 py-5 text-left"
      >
        <span className="text-[15px] font-semibold text-[#0A1F1C]">
          <span className="mr-3 font-serif text-[#373461]">
            {String(index + 1).padStart(2, "0")}.
          </span>
          {faq.q}
        </span>
        <ChevronDown
          size={18}
          className="mt-0.5 shrink-0 text-[#0A1F1C]/40 transition-transform duration-300"
          style={{ transform: open ? "rotate(180deg)" : "rotate(0deg)" }}
        />
      </button>
      <div
        className="overflow-hidden transition-all duration-300"
        style={{ maxHeight: open ? "300px" : "0px", opacity: open ? 1 : 0 }}
      >
        <p className="pb-5 pl-8 text-[15px] leading-relaxed text-[#0A1F1C]/65">
          {faq.a}
        </p>
      </div>
    </div>
  );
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

/* ─── Main export ────────────────────────────────────────────────────── */
export default function PricingSection() {



  function toggleAddon(label) {
    setSelectedAddons((prev) =>
      prev.includes(label) ? prev.filter((a) => a !== label) : [...prev, label]
    );
  }

  const [billing, setBilling] = useState("Annually");
  const [openGroups, setOpenGroups] = useState(
    Object.fromEntries(FEATURE_GROUPS.map((g) => [g.id, true]))
  );
  const [tooltip, setTooltip] = useState(null);
  const [showComparison, setShowComparison] = useState(false);
  const comparisonRef = useRef(null);
  const annual = billing === "Annually";

  function price(plan) {
    return annual ? plan.priceAnnually : plan.priceMonthly;
  }

  function toggleGroup(id) {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <section className="bg-gray-100 font-sans antialiased">
      <div className="h-px bg-linear-to-r from-transparent via-[#0A1F1C]/10 to-transparent" />

      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-10 lg:py-28">

        {/* ════════════════════════════
            SECTION HEADER
        ════════════════════════════ */}
        <div className="flex gap-16 w-full mx-auto mb-2">

            <div className="relative bg-[#373461] flex flex-col max-w-1/3 overflow-hidden w-full rounded-3xl shadow-sm shadow-[#373461]/25">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-10"
                    style={{
                        background:
                        "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
                    }}
                />
            <h1 className="text-2xl whitespace-nowrap relative block  py-10 px-7 font-semibold tracking-tight text-center md:text-start text-white">
              Pricing & Plans
            </h1>
          </div>
          <div>
            <h2 className="font-serif text-[2.4rem] leading-[1.1] tracking-tight text-[#0A1F1C] sm:text-5xl">
                Simple, all-inclusive plans.{" "}
                <span className="italic">No hidden charges.</span>
            </h2>
            <p className="mx-auto mt-4 text-[16px] leading-relaxed text-[#0A1F1C]/60">
                All statutory CAC fees, professional service charges, and document
                delivery costs are included. What you see is exactly what you pay.
            </p> 
          </div>


        </div>

        {/* ════════════════════════════
            PLAN CARDS
        ════════════════════════════ */}
        <section className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
          <div className="mb-8 text-center">
            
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
          
        </section>

        {/* ════════════════════════════
            FEATURE COMPARISON TABLE
        ════════════════════════════ */}
        <div className="mt-20">

          {/* ── Collapsible trigger ── */}
          <div className="flex flex-col items-center gap-3">
            <a href="/packages#comparison"
              
              className="group flex items-center gap-3 rounded-full border border-[#0A1F1C]/12 bg-white px-7 py-3.5 shadow-sm transition-all duration-200 hover:border-[#373461]/30 hover:shadow-md active:scale-95"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#373461]/8 transition-colors group-hover:bg-[#373461]/15">
                <ChevronDown
                  size={15}
                  className="text-[#373461] transition-transform duration-300"
                  style={{ transform: showComparison ? "rotate(180deg)" : "rotate(0deg)" }}
                />
              </span>
              <span className="text-[15px] font-semibold text-[#0A1F1C]">
                {showComparison ? "Hide" : "See"} full feature comparison
              </span>
              <span className="rounded-full bg-[#373461]/8 px-2.5 py-0.5 text-[11px] font-bold text-[#373461]">
                39 features
              </span>
            </a>
            {!showComparison && (
              <p className="text-[13px] text-[#0A1F1C]/35">
                Compare every included feature across all three plans side by side.
              </p>
            )}
          </div>

          {/* ── Animated collapse wrapper ── */}
          <div
            ref={comparisonRef}
            style={{
              display: "grid",
              gridTemplateRows: showComparison ? "1fr" : "0fr",
              transition: "grid-template-rows 0.45s cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          >
            <div style={{ overflow: "hidden" }}>
              <div className="mb-2 mt-10 text-center">
                <h3 className="font-serif text-2xl font-semibold text-[#0A1F1C]">
                  Full feature comparison
                </h3>
                <p className="mt-2 text-[14px] text-[#0A1F1C]/50">
                  Every included feature, categorised and compared across all three plans.
                </p>
              </div>

          <div className="mt-6 overflow-hidden rounded-3xl border border-[#0A1F1C]/8 bg-white shadow-sm">

            {/* Sticky header row */}
            <div className="sticky top-0 z-20 grid grid-cols-[1fr_repeat(3,_minmax(0,_1fr))] border-b border-[#0A1F1C]/8 bg-white/95 backdrop-blur-sm">
              <div className="p-5" />
              {PLANS.map((plan) => (
                <div
                  key={plan.id}
                  className="flex flex-col items-center justify-center border-l border-[#0A1F1C]/6 p-4 text-center"
                  style={{
                    background: plan.id === "growth" ? "#37346108" : "transparent",
                  }}
                >
                  <p className="font-serif text-base font-semibold text-[#0A1F1C]">
                    {plan.name}
                  </p>
                  <p className="mt-0.5 font-semibold text-[#373461]">
                    {fmt(price(plan))}
                    <span className="ml-0.5 text-[11px] font-normal text-[#0A1F1C]/40">/mo</span>
                  </p>
                  {plan.id === "growth" && (
                    <span className="mt-1.5 rounded-full bg-[#373461] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                      Popular
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Feature groups */}
            {FEATURE_GROUPS.map((group, gi) => {
              const GroupIcon = group.icon;
              const isOpen = openGroups[group.id];
              return (
                <div key={group.id} className={gi > 0 ? "border-t border-[#0A1F1C]/6" : ""}>

                  {/* Group header — clickable to collapse */}
                  <button
                    onClick={() => toggleGroup(group.id)}
                    className="flex w-full items-center gap-3 border-b border-[#0A1F1C]/6 bg-[#F7F5F0] px-5 py-3.5 text-left transition-colors hover:bg-[#F0EDE8]"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#373461]/10">
                      <GroupIcon size={14} className="text-[#373461]" />
                    </span>
                    <span className="flex-1 text-[13px] font-bold uppercase tracking-wider text-[#0A1F1C]/70">
                      {group.label}
                    </span>
                    <ChevronDown
                      size={15}
                      className="text-[#0A1F1C]/30 transition-transform duration-200"
                      style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0)" }}
                    />
                  </button>

                  {/* Feature rows */}
                  {isOpen &&
                    group.rows.map((row, ri) => (
                      <div
                        key={row.label}
                        className="grid grid-cols-[1fr_repeat(3,_minmax(0,_1fr))] border-b border-[#0A1F1C]/4 last:border-0"
                        style={{ background: ri % 2 === 0 ? "#FFFFFF" : "#FAFAF8" }}
                      >
                        {/* Feature label */}
                        <div className="flex items-center gap-2 px-5 py-3.5">
                          <span className="text-[13px] text-[#0A1F1C]/75">{row.label}</span>
                        </div>

                        {/* Plan cells */}
                        {PLANS.map((plan) => (
                          <div
                            key={plan.id}
                            className="flex items-center justify-center border-l border-[#0A1F1C]/5 px-3 py-3.5"
                            style={{
                              background:
                                plan.id === "growth"
                                  ? ri % 2 === 0
                                    ? "rgba(11,110,79,0.035)"
                                    : "rgba(11,110,79,0.055)"
                                  : "transparent",
                            }}
                          >
                            <CellIcon value={row[plan.id]} />
                          </div>
                        ))}
                      </div>
                    ))}
                </div>
              );
            })}

            {/* Table footer CTA row */}
            <div className="grid grid-cols-[1fr_repeat(3,_minmax(0,_1fr))] border-t border-[#0A1F1C]/8 bg-[#F7F5F0]">
              <div className="flex items-center px-5 py-5">
                <a href="/packages#compare" className="text-[13px] font-semibold text-[#0A1F1C]/50">
                  All plans include free lifetime support
                </a>
              </div>
              {/* {PLANS.map((plan) => (
                <div
                  key={plan.id}
                  className="flex items-center justify-center border-l border-[#0A1F1C]/6 p-4"
                >
                  <button
                    className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition-all hover:scale-105 active:scale-95"
                    style={
                      plan.id === "growth"
                        ? { background: "#373461", color: "#FFFFFF" }
                        : plan.id === "enterprise"
                        ? { background: "#0A1F1C", color: "#D4A954", border: "1px solid #D4A95440" }
                        : { border: "1.5px solid #37346140", color: "#373461" }
                    }
                  >
                    {plan.id === "starter" ? "Register" : plan.id === "growth" ? "Incorporate" : "Get started"}
                    <ArrowRight size={12} />
                  </button>
                </div>
              ))} */}
            </div>
          </div>
            </div>{/* end overflow:hidden inner */}
          </div>{/* end grid collapse wrapper */}
        </div>

        {/* ════════════════════════════
            TRUST STRIP
        ════════════════════════════ */}
        {/* <div className="mt-10 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
          {[
            { icon: Shield,     text: "All-inclusive CAC fees" },
            { icon: BadgeCheck, text: "No hidden charges, ever" },
            { icon: Zap,        text: "Instant name availability check" },
            { icon: Phone,      text: "Free 15-min onboarding call" },
            { icon: Globe2,     text: "5 states covered" },
          ].map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center gap-2 text-[13px] font-medium text-[#0A1F1C]/55">
              <Icon size={14} className="text-[#373461]" />
              {text}
            </div>
          ))}
        </div> */}

        {/* ════════════════════════════
            FAQ ACCORDION
        ════════════════════════════ */}
        <div className="mt-20">
            <div className="flex gap-16 w-full mx-auto mb-2">

                <div className="relative bg-[#373461] flex flex-col max-w-1/3 overflow-hidden w-full rounded-3xl shadow-sm shadow-[#373461]/25">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-10"
                        style={{
                            background:
                            "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
                        }}
                    />
                    <h1 className="text-2xl whitespace-nowrap relative block  py-10 px-7 font-semibold tracking-tight text-center md:text-start text-white">
                        Frequently asked questions
                    </h1>
                </div>
                <div>
                    <div className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-[#0A1F1C]/8 bg-white px-8 shadow-sm">
                        {FAQS.map((faq, i) => (
                            <FAQItem key={i} faq={faq} index={i} />
                        ))}
                    </div>
                </div>
            </div>          
        </div>

        {/* ════════════════════════════
            BOTTOM CTA STRIP
        ════════════════════════════ */}
        <div className="mt-14 overflow-hidden rounded-3xl bg-linear-to-r from-[#373461] to-[#1c1a36] px-8 py-10 text-center md:px-14">
            
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 80% 20%, #D4A954 0%, transparent 50%), radial-gradient(circle at 20% 80%, #373461 0%, transparent 50%)",
            }}
          />

          <p className="relative text-xs font-semibold uppercase tracking-widest text-[#ffffff]">
            Not sure which plan is right for you?
          </p>
          <h3 className="relative mt-3 font-serif text-2xl font-semibold text-white sm:text-3xl">
            Speak with a Formation advisor — free, no obligation.
          </h3>
          <p className="relative mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-white/55">
            Our corporate services team will assess your business structure, sector, and
            growth stage and recommend the most cost-effective path to full legal and
            commercial readiness.
          </p>
          <div className="relative mt-8 flex flex-wrap items-center justify-center gap-4">
            <button className="group flex items-center gap-2 rounded-full bg-blue-500 px-6 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-blue-500/30 transition-all hover:bg-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/20">
              <Phone size={16} />
              Book a free 15-min call
            </button>
            <button className="flex items-center gap-2 rounded-full border border-white/15 px-7 py-3.5 text-[15px] font-medium text-white/70 transition-all hover:border-white/30 hover:text-white">
              <HelpCircle size={16} />
              See full documentation
            </button>
          </div>
        </div>

      </div>

      <div className="h-px bg-linear-to-r from-transparent via-[#0A1F1C]/10 to-transparent" />
    </section>
  );
}
