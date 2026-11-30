import { localizeNairaText } from '@/lib/currency';
import CurrencyNote from '@/components/currency-note';
import { formatMoney } from '@/lib/currency';
import { Head, Link, usePage, useForm } from '@inertiajs/react';
import { createPortal } from 'react-dom';

import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Search, FileText, Building2, Users, Globe2, BookMarked,
  Shield, Receipt, Handshake, ArrowRight, ArrowLeft, Check, Clock,
  Menu, X, Phone, ChevronRight, BadgeCheck, ShieldCheck,
  Star, AlertCircle, Info, Zap, Award, ChevronDown, Lock,
  CreditCard, Loader2, Eye, EyeOff,
} from "lucide-react";
import ScrollMeter from "@/components/ui/scroll-meter";
import Header3 from "@/components/ui/header-3";
import CTAFooter from '@/components/ui/cta-footer';
import BookCallModal from "@/components/ui/book-call-modal";
import OrderModal from "@/components/ui/order-modal";
import { checkBusinessNameAvailability, NameSearchLimitError } from "../lib/checkBusinessName";
import NameSearchPaywall, { type PaywallPackage } from "@/components/name-search-paywall";

/* ══════════════════════════════════════════════════════════
   SCROLL ANIMATION HELPER COMPONENT
══════════════════════════════════════════════════════════ */
function AnimateOnScroll({ 
  children, 
  className = "", 
  animation = "fade-up", 
  delay = 0 
}: { 
  children: React.ReactNode; 
  className?: string; 
  animation?: "fade-up" | "fade-left" | "fade-right" | "zoom-in"; 
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          if (ref.current) observer.unobserve(ref.current);
        }
      },
      { threshold: 0.15 }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => {
      if (ref.current) observer.unobserve(ref.current);
    };
  }, []);

  const getAnimationStyles = () => {
    const base = "transition-all duration-700 ease-out";
    if (!isVisible) {
      switch (animation) {
        case "fade-left":
          return `${base} opacity-0 translate-x-10`;
        case "fade-right":
          return `${base} opacity-0 -translate-x-10`;
        case "zoom-in":
          return `${base} opacity-0 scale-95`;
        case "fade-up":
        default:
          return `${base} opacity-0 translate-y-10`;
      }
    }
    return `${base} opacity-100 translate-x-0 translate-y-0 scale-100`;
  };

  return (
    <div
      ref={ref}
      className={`${getAnimationStyles()} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   BUSINESS TYPE DATA
══════════════════════════════════════════════════════════ */
export const ENTITY_TYPES = [
  {
    id: "business-name",
    icon: FileText,
    color: "#373461",
    label: "Business Name",
    sublabel: "Registration",
    price: "₦15,000",
    timeline: "24–48 hrs",
    badge: null,
    heroLine: "The fastest, most affordable way to start trading legally in Nigeria.",
    description: [
      "A Business Name Registration is the simplest form of legal recognition for a business in Nigeria, governed by Part B of the Companies and Allied Matters Act (CAMA) 2020. It is suitable for sole traders, partnerships of up to 20 persons, and individuals who wish to trade under a name other than their own — without the complexity or cost of full company incorporation.",
      "Once registered, your business name is protected within Nigeria and you gain the legal authority to open a corporate bank account, enter contracts, issue invoices, and operate commercially under your chosen name. The registration is valid for an initial period and must be renewed to remain in good standing with the Corporate Affairs Commission.",
      "Formation handles the entire process — name availability search, BN 1 form preparation, CAC filing, fee payment, and physical certificate delivery — so you can focus on building your business from day one.",
    ],
    whoFor: [
      "Sole traders and freelancers starting out",
      "Informal businesses transitioning to legal status",
      "Partnerships with fewer than 20 members",
      "Market traders, artisans, and service providers",
    ],
    includes: [
      "Unlimited CAC name availability searches",
      "Business name reservation (60-day hold)",
      "CAC Form BN 1 preparation & filing",
      "Certificate of Registration (scanned + couriered)",
      "Official CAC stamp & seal",
      "Post-registration compliance guidance",
      "Free lifetime support",
    ],
    note: "Note: Business names do not confer limited liability. The owner remains personally liable for all business debts and obligations.",
    photo: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "private-ltd",
    icon: Building2,
    color: "#373461",
    label: "Private Limited",
    sublabel: "Company (Ltd)",
    price: "₦65,000",
    timeline: "5–7 days",
    badge: "Most popular",
    heroLine: "The gold standard for serious Nigerian businesses seeking credibility, investment, and growth.",
    description: [
      "A Private Limited Liability Company (Ltd) is the most widely used corporate structure in Nigeria, incorporated under Part A of CAMA 2020. It creates a separate legal entity — distinct from its owners — that can own property, enter contracts, sue and be sued, and continue in existence regardless of changes in ownership. Most importantly, the personal assets of directors and shareholders are shielded from company debts.",
      "The Private Limited Company is the structure of choice for businesses seeking institutional investment, applying for bank loans, tendering for government or corporate contracts, or operating in regulated sectors such as financial services, healthcare, or technology. Banks, investors, and procurement officers consistently prefer to engage with incorporated entities over sole traders or business names.",
      "Incorporation requires the preparation of a Memorandum and Articles of Association (MEMART), appointment of at least one director, allotment of shares, and registration of the company's registered office address. Formation manages the entire process — from MEMART drafting to RC Number issuance — with all statutory fees included in a single transparent price.",
    ],
    whoFor: [
      "Entrepreneurs seeking investment or financing",
      "Businesses tendering for government contracts",
      "Companies in regulated industries",
      "Founders building scalable, investor-ready ventures",
    ],
    includes: [
      "Full company name search & reservation",
      "Custom-drafted Memorandum & Articles of Association",
      "CAC Form CAC 1.1 preparation & e-filing",
      "RC Number issuance & Certificate of Incorporation",
      "Tax Identification Number (TIN) registration",
      "Share allotment documents & statutory registers",
      "Directors' particulars filing (CAC Form 7)",
      "Company seal procurement",
      "2-year digital document vault access",
      "Post-incorporation compliance checklist",
    ],
    note: null,
    photo: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "plc",
    icon: Globe2,
    color: "#373461",
    label: "Public Limited",
    sublabel: "Company (PLC)",
    price: "From ₦250,000",
    timeline: "14–21 days",
    badge: null,
    heroLine: "The structure for businesses intending to raise capital from the public and list on a stock exchange.",
    description: [
      "A Public Limited Company (PLC) is a corporate structure incorporated under CAMA 2020 that is authorised to offer its shares to the general public, either through a stock exchange listing or a public offer. A PLC must have a minimum share capital of ₦2 million (or such higher amount as may be prescribed), at least two directors, and a company secretary. Its financial statements must be audited annually and filed publicly.",
      "PLCs are subject to significantly greater regulatory oversight than Private Limited Companies — including mandatory disclosure requirements, Securities and Exchange Commission (SEC) registration for publicly offered securities, and Nigerian Exchange (NGX) listing rules where applicable. This transparency is also a strength: it enables PLCs to raise large amounts of capital from institutional and retail investors across Nigeria and internationally.",
      "Formation works with specialist corporate and capital markets counsel to structure and incorporate PLCs, prepare prospectuses, manage SEC notifications, and coordinate with NGX where a listing is intended. Each PLC engagement is scoped individually, with a senior Formation advisor assigned from day one.",
    ],
    whoFor: [
      "Companies intending to list on the Nigerian Exchange (NGX)",
      "Enterprises raising capital through a public offer",
      "Large, mature businesses requiring public accountability structures",
      "State-backed or parastatals seeking privatisation",
    ],
    includes: [
      "Entity structure assessment & legal opinion",
      "Custom MEMART for PLC structure",
      "CAC PLC incorporation filing",
      "SEC notification and registration support",
      "Minimum share capital compliance advice",
      "Company secretary appointment",
      "Auditor appointment coordination",
      "NGX pre-listing advisory (where applicable)",
      "Dedicated senior corporate advisor",
    ],
    note: "PLC engagements are individually scoped. Contact our advisory team for a tailored quote and timeline.",
    photo: "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "reservation",
    icon: Shield,
    color: "#373461",
    label: "Business Name",
    sublabel: "Reservation",
    price: "₦5,000",
    timeline: "Same day",
    badge: "Quick start",
    heroLine: "Lock in your chosen business name before someone else registers it — while you prepare your full application.",
    description: [
      "A Business Name Reservation allows you to secure your chosen trading name with the Corporate Affairs Commission for a period of 60 days, during which no other person can register the same name. This is the first step in any business registration process — and a critical one, as popular business names are claimed daily.",
      "The reservation gives you protected time to gather your incorporation documents, arrange your share capital, appoint directors, draft your MEMART, and complete your Formation onboarding — without the risk of losing your preferred name to a competitor. Upon completion of your full registration, the reserved name is automatically applied to your CAC application.",
      "Formation conducts a thorough availability search across the CAC register — checking for identical names, phonetically similar names, and names that may conflict with registered trademarks — before submitting your reservation. You receive a confirmation receipt from the CAC within the same business day.",
    ],
    whoFor: [
      "Founders finalising incorporation documents",
      "Entrepreneurs who have chosen a name but aren't ready to file",
      "Companies planning a rebrand or new entity launch",
      "Anyone who wants to secure a name before announcing publicly",
    ],
    includes: [
      "Comprehensive CAC name availability search",
      "Phonetic & trademark conflict check",
      "CAC name reservation filing",
      "60-day reservation confirmation receipt",
      "Automatic application to your full registration",
      "Advisory on name eligibility",
    ],
    note: "Reservation fees are credited in full toward your Business Name or Company incorporation when filed within the 60-day window.",
    photo: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "llp",
    icon: Handshake,
    color: "#373461",
    label: "Limited Liability",
    sublabel: "Partnership (LLP)",
    price: "₦85,000",
    timeline: "7–10 days",
    badge: null,
    heroLine: "A flexible, hybrid structure combining the tax efficiency of a partnership with the liability protection of a company.",
    description: [
      "A Limited Liability Partnership (LLP) is a relatively new business structure in Nigeria, introduced under CAMA 2020. It provides partners with limited liability protection — shielding their personal assets from the debts of the partnership — while retaining the operational flexibility and pass-through tax treatment of a traditional partnership. Unlike a Private Limited Company, an LLP is not subject to corporate income tax at the entity level; profits are taxed in the hands of individual partners.",
      "LLPs are particularly well-suited for professional service firms — law firms, accounting practices, consulting groups, and architectural studios — where the partnership model is commercially or professionally customary but personal liability exposure is unacceptable. The LLP Agreement governs the rights, obligations, profit-sharing arrangements, and governance of the partners, and can be structured to suit the specific needs of any professional practice.",
      "Formation prepares the LLP Agreement, manages CAC registration, handles partner particulars filings, and provides a post-registration compliance brief covering annual filing obligations and partnership governance best practices.",
    ],
    whoFor: [
      "Law firms and legal practices",
      "Accounting and audit firms",
      "Consulting and advisory partnerships",
      "Professional service businesses with multiple partners",
    ],
    includes: [
      "LLP name search & reservation",
      "Custom LLP Agreement drafting",
      "CAC LLP incorporation filing",
      "Partner particulars registration",
      "TIN registration for the LLP",
      "Designated partner appointment",
      "Post-registration compliance brief",
      "Annual filing calendar",
    ],
    note: null,
    photo: "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "ngo",
    icon: BookMarked,
    color: "#373461",
    label: "Incorporated",
    sublabel: "Trustee (NGO)",
    price: "₦90,000",
    timeline: "14–21 days",
    badge: null,
    heroLine: "The correct legal structure for NGOs, charities, churches, mosques, and community organisations in Nigeria.",
    description: [
      "An Incorporated Trustee (IT) is the appropriate legal structure for non-profit organisations, religious bodies, charitable foundations, community development associations, and professional associations in Nigeria. Incorporated under Part F of CAMA 2020, an IT is a perpetual legal entity — it continues in existence regardless of changes in its membership — and can own property, open bank accounts, enter contracts, and receive grants in its own name.",
      "The CAC requires that an IT publish its intention to register in at least two national newspapers and await a 28-day objection period before the registration can be finalised. Formation manages this publication process, prepares the Constitution (the governing document of the organisation), drafts trustee appointment documents, and handles all CAC correspondence through to certificate issuance.",
      "For faith-based organisations specifically, Formation advises on the interaction between IT registration and applicable sector regulations, including requirements from the National Council of Churches, the Supreme Council for Islamic Affairs, and relevant state government ministries where applicable.",
    ],
    whoFor: [
      "NGOs and charitable foundations",
      "Churches, mosques, and religious organisations",
      "Community development associations (CDAs)",
      "Professional bodies and trade associations",
    ],
    includes: [
      "Newspaper publication of notice (2 national papers)",
      "28-day CAC objection period management",
      "Custom Constitution drafting",
      "Trustee appointment & particulars filing",
      "CAC Form IT 1 preparation & filing",
      "Certificate of Incorporation (Incorporated Trustees)",
      "TIN registration",
      "Post-registration regulatory compliance brief",
    ],
    note: "The 28-day newspaper publication period is a mandatory CAC requirement. This affects the minimum registration timeline for all Incorporated Trustees.",
    photo: "https://images.unsplash.com/photo-1559027615-cd4628902d4a?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "trademark",
    icon: Award,
    color: "#373461",
    label: "Trademark",
    sublabel: "Registration",
    price: "₦55,000",
    timeline: "12–18 months",
    badge: null,
    heroLine: "Protect your brand name, logo, and tagline from imitation — and enforce your rights if they are infringed.",
    description: [
      "Trademark registration with Nigeria's Trademarks, Patents and Designs Registry gives your brand name, logo, tagline, and other distinctive marks enforceable legal protection under Nigerian law. A registered trademark gives you the exclusive right to use the mark in commerce for the goods or services specified in your registration, and the right to prevent others from using confusingly similar marks without your authorisation.",
      "The trademark application process begins with a clearance search — assessing whether the mark is available and registrable in the relevant class or classes of goods and services (Nigeria uses the Nice Classification System, which covers 45 classes). Formation prepares and files your TM-50 application, manages correspondence with the Registry during examination, monitors the publication of the mark in the Trade Marks Journal (the 60-day period during which third parties may file opposition), and follows through to certificate issuance.",
      "Nigerian trademark registrations are valid for 7 years from the filing date and are renewable in perpetuity. Formation maintains a renewal calendar for all registered clients and issues advance reminders at 12, 6, and 3 months before each renewal date.",
    ],
    whoFor: [
      "Businesses with distinctive brand names or logos",
      "Entrepreneurs launching new products or services",
      "Companies that have experienced brand imitation",
      "Founders seeking to protect IP before scaling",
    ],
    includes: [
      "Comprehensive trademark clearance search",
      "Nice Classification class selection advice",
      "TM-50 application preparation & filing",
      "Registry correspondence management",
      "Trade Marks Journal monitoring",
      "Opposition period management",
      "Certificate of Registration delivery",
      "7-year renewal calendar & reminders",
    ],
    note: "The Nigerian trademark process typically takes 12–18 months from filing to certificate, subject to Registry workload and examination requirements.",
    photo: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "tin-vat",
    icon: Receipt,
    color: "#373461",
    label: "TIN & VAT",
    sublabel: "Registration",
    price: "₦12,000",
    timeline: "3–5 days",
    badge: "Required",
    heroLine: "Obtain your Tax Identification Number and VAT registration — prerequisites for banking, contracting, and compliance.",
    description: [
      "Every business operating in Nigeria is required by the Federal Inland Revenue Service (FIRS) to obtain a Tax Identification Number (TIN). The TIN is a unique identifier used across all federal tax filings and is required to open a corporate bank account, apply for a Tax Clearance Certificate, bid for government contracts, and register for VAT. For newly incorporated companies, TIN registration is typically completed as part of the incorporation process — but many businesses with existing registrations have not formalised their TIN status.",
      "Value Added Tax (VAT) registration is mandatory for every business with an annual turnover of ₦25 million or more. Once registered, you are required to charge VAT (currently 7.5%) on taxable supplies, file monthly VAT returns with the FIRS, and remit collected VAT. Failure to register when required, or to file and remit on schedule, attracts significant penalties and interest under the Finance Act.",
      "Formation verifies your TIN status with the FIRS, completes TIN registration where it has not been obtained, manages VAT registration, and provides a post-registration VAT compliance guide — covering charging, invoicing, filing, and remittance obligations — to ensure your business is fully compliant from its first taxable transaction.",
    ],
    whoFor: [
      "All newly incorporated businesses",
      "Existing businesses without formal TIN registration",
      "Businesses approaching the ₦25m VAT threshold",
      "Companies applying for Tax Clearance Certificates",
    ],
    includes: [
      "FIRS TIN verification & registration",
      "Corporate TIN certificate",
      "VAT registration (Form 001)",
      "VAT registration certificate",
      "VAT compliance guide (filing, invoicing, remittance)",
      "Monthly VAT return template",
      "FIRS e-Tax portal setup",
    ],
    note: "VAT registration is compulsory for businesses with annual turnover of ₦25 million or more. Formation advises on threshold monitoring to ensure timely registration.",
    photo: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=800&q=80",
  },
];

/* ══════════════════════════════════════════════════════════
   REGISTRATION STEPS — fallback content, used only if this page
   hasn't been seeded/edited in the pages module yet (see
   PageContentSeeder / Admin > Website Pages > Business Registration).
══════════════════════════════════════════════════════════ */
const DEFAULT_HERO = {
  eyebrow: "Business Registration",
  title: "Register your business in Nigeria",
};

const DEFAULT_STEPS = [
  {
    number: "01",
    color: "#373461",
    title: "Search your business name",
    body: "Use our live CAC search tool to check whether your preferred business name is available. We check for identical names, phonetically similar names, and potential trademark conflicts — all in real time.",
    tip: "Try several variations. Names with common words are often already taken.",
  },
  {
    number: "02",
    color: "#373461",
    title: "Choose your entity type",
    body: "Select the legal structure that fits your business model, liability appetite, and growth ambitions. Our advisors are available to guide you if you are unsure — at no cost and with no commitment.",
    tip: "Most SMEs start with a Business Name or Private Limited Company.",
  },
  {
    number: "03",
    color: "#373461",
    title: "Submit your details",
    body: "Complete our secure online form with your director, shareholder, and business information. For company incorporations, you'll upload a valid government-issued ID and a utility bill as part of the CAC's KYC requirements.",
    tip: "Formation never shares your personal data with third parties without your explicit consent.",
  },
  {
    number: "04",
    color: "#373461",
    title: "We handle all the filing",
    body: "Formation prepares every statutory document — MEMART, CAC forms, director resolutions — and submits them directly through our accredited CAC e-filing channel. You receive real-time status updates throughout.",
    tip: "All CAC statutory fees are included in your Formation quote. No surprise charges.",
  },
  {
    number: "05",
    color: "#373461",
    title: "Receive your certificate",
    body: "Upon CAC approval, your Certificate of Registration or Incorporation is scanned and emailed to you immediately. The original is couriered to your address within 3–5 working days. Your business is now legally registered.",
    tip: "Keep multiple certified copies. Banks and government agencies often retain originals.",
  },
];

/* ══════════════════════════════════════════════════════════
   COMPARISON TABLE DATA
══════════════════════════════════════════════════════════ */
const DEFAULT_COMPARE_ROWS = [
  { attribute: "Legal personality",     bn: "None",             ltd: "Separate entity",  llp: "Separate entity",  ngo: "Separate entity"  },
  { attribute: "Personal liability",    bn: "Unlimited",        ltd: "Limited",          llp: "Limited",          ngo: "Limited"          },
  { attribute: "Minimum members",       bn: "1",                ltd: "1 director",       llp: "2 partners",       ngo: "2 trustees"       },
  { attribute: "Share capital",         bn: "None required",    ltd: "None (any amount)",llp: "None required",    ngo: "Not applicable"   },
  { attribute: "Tax treatment",         bn: "Personal income",  ltd: "Company Income Tax",llp: "Personal income",  ngo: "Exempt (if registered)" },
  { attribute: "Public disclosure",     bn: "Minimal",          ltd: "Annual returns",   llp: "Annual returns",   ngo: "Annual reports"   },
  { attribute: "Bank account",          bn: "✓ Yes",            ltd: "✓ Yes",            llp: "✓ Yes",            ngo: "✓ Yes"            },
  { attribute: "Raise investment",      bn: "✗ No",             ltd: "✓ Yes",            llp: "✓ Limited",        ngo: "✗ Grants only"    },
  { attribute: "CAC registration time", bn: "24–48 hrs",        ltd: "5–7 days",         llp: "7–10 days",        ngo: "14–21 days"       },
  { attribute: "Formation price",       bn: "₦15,000",          ltd: "₦65,000",          llp: "₦85,000",          ngo: "₦90,000"          },
];

/* ══════════════════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════════════════ */
function SectionEyebrow({ light, label }: { light?: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <span className={`h-px w-8 ${light ? "bg-white/40" : "bg-gray-300"}`} />
      <span className={`text-xs font-semibold uppercase tracking-widest ${light ? "text-white/60" : "text-gray-500"}`}>
        {label}
      </span>
    </div>
  );
}

export function consumeResumeParams(entityId: string) {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get("continue") !== "1" || params.get("entity") !== entityId) return null;

  const name = params.get("name") || "";
  params.delete("continue");
  params.delete("entity");
  params.delete("name");
  const newSearch = params.toString();
  window.history.replaceState({}, "", window.location.pathname + (newSearch ? `?${newSearch}` : "") + window.location.hash);

  return { name };
}

/* ══════════════════════════════════════════════════════════
   NAME SEARCH COMPONENT
══════════════════════════════════════════════════════════ */
function NameSearch() {
  const [query, setQuery] = useState("");
  const [registerOpen, setRegisterOpen] = useState(false);
  const [modalStep, setModalStep] = useState("search");

  const defaultEntity = ENTITY_TYPES.find((e) => e.id === "business-name") || ENTITY_TYPES[0];

  useEffect(() => {
    const resume = consumeResumeParams(defaultEntity.id);
    if (resume) {
      setQuery(resume.name);
      setModalStep("payment");
      setRegisterOpen(true);
    }
  }, []);

  // Typing never calls the CAC API — every lookup costs a Prembly call and
  // the endpoint is throttled. The one lookup happens when the guest presses
  // "Search name" (or Enter): the register modal checks the name once on open.
  function handleSearchClick() {
    if (!query.trim()) {
      document.getElementById("name-search")?.focus();
      return;
    }
    setModalStep("search");
    setRegisterOpen(true);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSearchClick();
    }
  }

  return (
    <div className="w-full max-w-2xl">
      <label htmlFor="name-search" className="mb-2.5 block text-sm font-semibold text-white">
        Check if your business name is available
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            id="name-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="e.g. Adaeze Foods Limited"
            className="w-full rounded-xl border border-white/15 bg-white/10 py-3.5 sm:py-4 pl-11 pr-4 text-sm sm:text-[15px] text-white placeholder:text-white/30 outline-none backdrop-blur-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <button
          onClick={handleSearchClick}
          className="shrink-0 rounded-xl bg-blue-500 px-6 py-3.5 sm:py-4 text-sm sm:text-[15px] font-semibold text-white transition-all hover:bg-blue-600 active:scale-95"
        >
          Search name
        </button>
      </div>

      <p className="mt-2 text-[11px] sm:text-[12px] text-white/40">
        Searches the live CAC database · Results are indicative and subject to final CAC review
      </p>

      {registerOpen && (
        <RegisterModal
          entity={defaultEntity}
          initialQuery={query}
          initialStep={modalStep}
          onClose={() => setRegisterOpen(false)}
        />
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   FLOATING LABEL INPUT
══════════════════════════════════════════════════════════ */
function FloatingInput({
  id, label, type = "text", value, onChange, error,
  icon: IconCmp, rightSlot, inputRef, autoComplete,
}: any) {
  return (
    <div>
      <div className="relative">
        {IconCmp && (
          <IconCmp
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#0A1F1C]/30 peer-focus:text-blue-500"
          />
        )}
        <input
          id={id}
          ref={inputRef}
          type={type}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          placeholder=" "
          className={`peer w-full rounded-xl border pt-6 pb-2.5 text-sm sm:text-[15px] text-[#0A1F1C] outline-none transition ${
            IconCmp ? "pl-11" : "pl-4"
          } ${rightSlot ? "pr-11" : "pr-4"} ${
            error
              ? "border-[#B3401F]/40 bg-[#FBF2EF] focus:border-[#B3401F] focus:ring-2 focus:ring-[#B3401F]/15"
              : "border-[#0A1F1C]/12 bg-[#FAFAF8] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          }`}
        />
        <label
          htmlFor={id}
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-xs sm:text-[15px] text-[#0A1F1C]/40 transition-all duration-150 ${
            IconCmp ? "left-11" : "left-4"
          } peer-focus:top-3.5 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:font-semibold peer-focus:text-blue-600 peer-[:not(:placeholder-shown)]:top-3.5 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:font-semibold peer-[:not(:placeholder-shown)]:text-[#0A1F1C]/50`}
        >
          {label}
        </label>
        <span>{rightSlot}</span>
      </div>
      {error && <p className="mt-1.5 text-[12px] font-medium text-[#B3401F]">{error}</p>}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   REGISTER MODAL — Responsive Popup
══════════════════════════════════════════════════════════ */
// Registered names the CAC lookup found that resemble the searched one. The
// API can return a long list, so keep a handful: unique, not the searched name
// itself, and best matches first (names sharing the searched text lead).
const MAX_SIMILAR_NAMES = 4;
const MAX_NAME_SERVICES = 6;

// Packages that include a CAC name registration — mirrors
// Package::scopeIncludingNameRegistration(): the package IS one of these
// registration types, or it bundles a service of one of those types.
const NAME_REGISTRATION_PACKAGE_TYPES = ["business_name", "private_ltd", "plc", "llp", "ngo_trustee", "trademark"];
const NAME_REGISTRATION_SERVICE_SLUGS = [
  "business-name",
  "private-limited-company",
  "public-limited-company",
  "limited-liability-partnership",
  "incorporated-trustees-ngo",
  "trademark",
];

function includesNameRegistration(pkg: any): boolean {
  if (NAME_REGISTRATION_PACKAGE_TYPES.includes(pkg?.service_type)) return true;
  return (pkg?.services ?? []).some((s: any) => NAME_REGISTRATION_SERVICE_SLUGS.includes(s?.service_type?.slug));
}

function pickSimilarNames(similar: unknown, searched: string): string[] {
  if (!Array.isArray(similar)) return [];
  const target = searched.trim().toLowerCase();
  const seen = new Set<string>([target]);
  const names: string[] = [];
  for (const item of similar) {
    if (typeof item !== "string") continue;
    const name = item.trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  names.sort((a, b) => Number(b.toLowerCase().includes(target)) - Number(a.toLowerCase().includes(target)));
  return names.slice(0, MAX_SIMILAR_NAMES);
}

export function RegisterModal({ entity, onClose, initialQuery = "", initialStep = "search" }: any) {
  const Icon = entity.icon;
  // The modal calls the business-name product "Company Name" registration.
  const entityLabel = entity.id === "business-name" ? "Company Name" : entity.label;
  const page: any = usePage();
  const isAuthenticated = !!page?.props?.auth?.user;
  const authedUser = page?.props?.auth?.user;

  const [step, setStep] = useState(initialStep);
  const [query, setQuery] = useState(initialQuery);
  const [nameState, setNameState] = useState("idle");
  // Set once the server says this visitor has used their free searches — the
  // search step then shows the packages instead (see NameSearchPaywall).
  const [limitInfo, setLimitInfo] = useState<{ limit: number; packages: PaywallPackage[] } | null>(null);
  // Free searches left after the last check; null/undefined = no limit.
  const [freeLeft, setFreeLeft] = useState<number | null>(null);
  // A few registered names similar to the one just checked.
  const [similar, setSimilar] = useState<string[]>([]);
  // The cac_name_searches row that proved the name available — handed to the
  // package page so the cart (and checkout) can re-verify it.
  const [searchId, setSearchId] = useState<number | null>(null);
  const packages: any[] = Array.isArray(page?.props?.packages) ? page.props.packages : [];
  const namePackages = packages.filter(includesNameRegistration);
  // Standalone services that also need a company name (the same services whose
  // "Add to cart" asks for a CAC name check — Service::name_search_entity_type).
  const services: any[] = Array.isArray(page?.props?.services) ? page.props.services : [];
  const nameServices = services.filter((s: any) => !!s?.name_search_entity_type).slice(0, MAX_NAME_SERVICES);
  const [showPassword, setShowPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const abortRef = useRef<any>(null);
  const inputRef = useRef<any>(null);

  const loginForm = useForm({ email: "", password: "", remember: false, redirect_to: "" });
  const signupForm = useForm({ name: "", email: "", password: "", password_confirmation: "", terms: false, redirect_to: "" });
  const payForm = useForm({ entity_id: entity.id, business_name: "" });

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = prevOverflow;
      clearTimeout(t);
    };
  }, [onClose, step]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (initialStep === "payment") {
      if (initialQuery) payForm.setData("business_name", initialQuery);
      return;
    }
    if (!initialQuery || initialQuery.trim().length < 3) return;
    runCheck(initialQuery);
  }, []);

  async function runCheck(val: string) {
    setNameState("checking");
    setSimilar([]);
    setSearchId(null);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await checkBusinessNameAvailability(val.trim(), { signal: controller.signal, entityType: entity.id });
      setFreeLeft(typeof result.free_searches_remaining === "number" ? result.free_searches_remaining : null);
      setSimilar(pickSimilarNames(result.similar, val));
      setSearchId(typeof result.id === "number" ? result.id : null);
      setNameState(result.available ? "available" : "taken");
    } catch (err: any) {
      if (err.name === "AbortError" || err.name === "CanceledError") return;
      if (err instanceof NameSearchLimitError) {
        setLimitInfo({ limit: err.limit, packages: err.packages });
        setNameState("limit");
        return;
      }
      setNameState("error");
    }
  }

  // Typing never calls the CAC API (each lookup costs a Prembly call and the
  // endpoint is throttled) — it only drops any earlier result, so "Continue"
  // can't be used with a name that hasn't been checked. The lookup happens
  // when the guest presses "Check name" (or Enter).
  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setQuery(e.target.value);
    abortRef.current?.abort();
    setSimilar([]);
    setSearchId(null);
    setNameState("idle");
  }

  function handleCheckSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim().length < 3) {
      setNameState("short");
      return;
    }
    runCheck(query);
  }

  function resolveRoute(name: string, fallback: string) {
    return typeof (window as any).route === "function" ? (window as any).route(name) : fallback;
  }

  function buildResumeUrl() {
    const params = new URLSearchParams(window.location.search);
    params.set("continue", "1");
    params.set("entity", entity.id);
    params.set("name", query);
    return window.location.pathname + "?" + params.toString();
  }

  // Next: pick a package that includes company name registration. The checked
  // name travels in the link to the package page (see packageHref()).
  function handleContinue() {
    setStep("packages");
  }

  // Same hand-over for packages (/packages/{slug}) and services (/services/{slug}).
  function carryHref(basePath: string, slug: string) {
    const params = new URLSearchParams({ name: query.trim() });
    if (searchId !== null) params.set("name_search_id", String(searchId));
    return `${basePath}/${slug}?${params.toString()}`;
  }

  function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    loginForm.transform((data) => ({
      ...data,
      redirect_to: buildResumeUrl(),
    }));
    loginForm.post(resolveRoute("login", "/login"), {
      preserveScroll: true,
      preserveState: true,
      headers: { "X-Inline-Auth": "true" },
      onSuccess: () => setStep("payment"),
    });
  }

  function handleSignupSubmit(e: React.FormEvent) {
    e.preventDefault();
    signupForm.transform((data) => ({
      ...data,
      redirect_to: buildResumeUrl(),
    }));
    signupForm.post(resolveRoute("register", "/register"), {
      preserveScroll: true,
      preserveState: true,
      headers: { "X-Inline-Auth": "true" },
      onSuccess: () => setStep("payment"),
    });
  }

  function handlePaySubmit(e: React.FormEvent) {
    e.preventDefault();
    payForm.post(resolveRoute("registrations.pay", "/registrations/pay"), {
      preserveScroll: true,
    });
  }

  const STATUS: Record<string, { text: string; color: string; dot: string } | null> = {
    idle:      null,
    short:     { text: "Enter at least 3 characters.",        color: "#B3401F",             dot: "bg-[#B3401F]"             },
    checking:  { text: "Checking CAC register…",              color: "rgba(10,31,28,0.45)", dot: "animate-pulse bg-gray-400" },
    available: { text: `"${query}" appears to be available`,  color: "#373461",             dot: "bg-[#373461]"             },
    taken:     { text: `"${query}" is already registered`,     color: "#B3401F",             dot: "bg-[#B3401F]"             },
    error:     { text: "Couldn't reach the CAC register — try again", color: "#B3401F",      dot: "bg-[#B3401F]"             },
  };
  const status = STATUS[nameState];

  const STEP_META: Record<string, { title: string }> = {
    search:  { title: "Search a name to begin your registration" },
    packages: { title: "Choose a package or service to register your company name" },
    login:   { title: "Sign in to continue your registration" },
    signup:  { title: "Create an account to continue your registration" },
    payment: { title: "Complete payment to finish your registration" },
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 sm:p-6"
      onMouseDown={onClose}
    >
      <div className="absolute inset-0 bg-[#0A1F1C]/60 backdrop-blur-sm" />

        <div
          className="relative w-full max-w-lg rounded-2xl sm:rounded-3xl bg-white p-1 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          onMouseDown={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label={`Register ${entityLabel} ${entity.sublabel}`}
        >
          <div className="overflow-y-auto p-4 sm:p-6 my-auto">
              <button
                onClick={onClose}
                aria-label="Close"
                className="absolute right-3 top-3 sm:right-4 sm:top-4 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full text-[#0A1F1C]/40 transition hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C]"
              >
                <X size={18} />
              </button>

              {step !== "search" && (
                <button
                  onClick={() => setStep("search")}
                  aria-label="Back"
                  className="absolute left-3 top-3 sm:left-4 sm:top-4 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full text-[#0A1F1C]/40 transition hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C]"
                >
                  <ArrowLeft size={18} />
                </button>
              )}

              <div className={`flex items-start gap-3 sm:gap-4 pr-6 ${step !== "search" ? "pl-6 sm:pl-8" : ""}`}>
                <span
                  className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl"
                  style={{ background: entity.color + "18" }}
                >
                  <Icon size={20} style={{ color: entity.color }} />
                </span>
                <div>
                  <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest" style={{ color: entity.color }}>
                    {entityLabel} {entity.sublabel}
                  </p>
                  <h3 className="mt-0.5 font-serif text-lg sm:text-xl font-semibold text-[#0A1F1C] leading-snug">
                    {STEP_META[step].title}
                  </h3>
                </div>
              </div>

              <div className="mt-3 sm:mt-4 flex items-center gap-2.5">
                <span
                  className="rounded-full px-2.5 py-0.5 sm:px-3 sm:py-1 text-[11px] sm:text-[12px] font-semibold"
                  style={{ background: entity.color + "10", color: entity.color }}
                >
                  {localizeNairaText(entity.price)}
                </span>
                <span className="flex items-center gap-1.5 rounded-full bg-[#0A1F1C]/5 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[11px] sm:text-[12px] font-medium text-[#0A1F1C]/55">
                  <Clock size={12} /> {entity.timeline}
                </span>
              </div>

              {/* STEP: SEARCH */}
              {step === "search" && nameState === "limit" && limitInfo && (
                <NameSearchPaywall limit={limitInfo.limit} packages={limitInfo.packages} />
              )}
              {step === "search" && nameState !== "limit" && (
                <>
                  <div className="mt-5 sm:mt-6">
                    <form onSubmit={handleCheckSubmit} className="flex items-stretch gap-2">
                      <div className="min-w-0 flex-1">
                        <FloatingInput
                          id="register-modal-search"
                          label="Proposed business name"
                          icon={Search}
                          inputRef={inputRef}
                          value={query}
                          onChange={handleChange}
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={nameState === "checking" || !query.trim()}
                        className="shrink-0 rounded-xl bg-blue-500 px-4 text-sm sm:text-[15px] font-semibold text-white transition-all hover:bg-blue-600 active:scale-95 disabled:opacity-50"
                      >
                        {nameState === "checking" ? "Checking…" : "Check name"}
                      </button>
                    </form>

                    <div className="mt-3 min-h-[24px]">
                      {status && (
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${status.dot}`} />
                          <p className="text-xs sm:text-[13px] font-medium" style={{ color: status.color }}>{status.text}</p>
                          {nameState === "error" && (
                            <button
                              onClick={() => runCheck(query)}
                              className="text-xs font-semibold text-blue-500 hover:text-blue-600"
                            >
                              Try again
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {(nameState === "available" || nameState === "taken") && similar.length > 0 && (
                      <div className="mt-3 rounded-xl border border-[#0A1F1C]/10 bg-[#0A1F1C]/[0.03] px-3.5 py-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0A1F1C]/45">
                          {nameState === "taken" ? "Similar registered names" : "Similar names already on the register"}
                        </p>
                        <ul className="mt-2 space-y-1.5">
                          {similar.map((name) => (
                            <li key={name} className="flex items-center gap-2 text-xs sm:text-[13px] text-[#0A1F1C]/75">
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0A1F1C]/25" />
                              <span className="min-w-0 truncate" title={name}>{name}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {freeLeft !== null && (nameState === "available" || nameState === "taken") && (
                      <p className="mt-3 text-[11px] sm:text-[12px] font-medium text-[#8A6D1D]">
                        {freeLeft === 0
                          ? "That was your last free search."
                          : `${freeLeft} free search${freeLeft === 1 ? "" : "es"} left.`}
                      </p>
                    )}

                    <p className="mt-1 text-[11px] sm:text-[12px] text-[#0A1F1C]/35">
                      Searches the live CAC database · Results are indicative and subject to final CAC review
                    </p>
                  </div>

                  <button
                    onClick={handleContinue}
                    disabled={nameState !== "available"}
                    className="mt-5 sm:mt-6 flex w-full items-center justify-between gap-3 rounded-xl px-5 py-2.5 sm:py-3 text-left text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                    style={{ background: entity.color }}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-medium leading-none text-white/75">Continue with</span>
                      <span className="mt-1 block truncate text-sm sm:text-[15px] font-semibold leading-tight" title={query}>
                        {query || "…"}
                      </span>
                    </span>
                    <ArrowRight size={16} className="shrink-0" />
                  </button>
                  {nameState === "error" && (
                    <p className="mt-2.5 text-center text-[11px] text-[#B3401F]">
                      We couldn't verify this name — please try the check again before continuing.
                    </p>
                  )}
                  {nameState === "taken" && (
                    <p className="mt-2.5 text-center text-[11px] text-[#B3401F]">
                      This name is already registered — try a different one.
                    </p>
                  )}
                  {(nameState === "available" || nameState === "checking" || nameState === "idle") && (
                    <p className="mt-2.5 text-center text-[11px] text-[#0A1F1C]/35">
                      All CAC statutory fees for {entityLabel} {entity.sublabel} are included · No hidden charges
                    </p>
                  )}
                </>
              )}

              {/* STEP: PACKAGES */}
              {step === "packages" && (
                <div className="mt-5 sm:mt-6">
                  <div className="rounded-xl bg-[#0A1F1C]/[0.04] px-4 py-2.5">
                    <p className="text-[11px] font-medium leading-none text-[#0A1F1C]/50">Registering</p>
                    <p className="mt-1 truncate text-sm sm:text-[15px] font-semibold leading-tight text-[#0A1F1C]" title={query}>
                      {query}
                    </p>
                  </div>

                  {namePackages.length > 0 ? (
                    <div className="mt-3 max-h-[42vh] space-y-2.5 overflow-y-auto pr-0.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0A1F1C]/45">Packages</p>
                      {namePackages.map((pkg: any) => (
                        <a
                          key={pkg.id}
                          href={carryHref("/packages", pkg.slug)}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#0A1F1C]/10 bg-white px-4 py-3 transition-colors hover:border-[#373461]/40 hover:bg-[#373461]/[0.03]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-[#0A1F1C]">{pkg.name}</span>
                              {pkg.is_featured && (
                                <span className="shrink-0 rounded-full bg-[#373461]/10 px-2 py-0.5 text-[10px] font-semibold text-[#373461]">
                                  Popular
                                </span>
                              )}
                            </div>
                            {pkg.tagline && <p className="mt-0.5 truncate text-xs text-[#0A1F1C]/50">{pkg.tagline}</p>}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-sm font-semibold text-[#0A1F1C]">{formatMoney(pkg.price)}</span>
                            <ArrowRight size={14} className="text-[#373461]" />
                          </div>
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-4 text-center text-xs sm:text-[13px] text-[#0A1F1C]/55">
                      No packages are available right now.
                    </p>
                  )}

                  {nameServices.length > 0 && (
                    <div className="mt-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0A1F1C]/45">Related services</p>
                      <div className="mt-2 max-h-[30vh] space-y-2.5 overflow-y-auto pr-0.5">
                        {nameServices.map((svc: any) => (
                          <a
                            key={svc.id}
                            href={carryHref("/services", svc.slug)}
                            className="flex items-center justify-between gap-3 rounded-xl border border-[#0A1F1C]/10 bg-white px-4 py-3 transition-colors hover:border-[#373461]/40 hover:bg-[#373461]/[0.03]"
                          >
                            <span className="min-w-0 truncate text-sm font-semibold text-[#0A1F1C]">{svc.name}</span>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="text-sm font-semibold text-[#0A1F1C]">
                                {svc.price === null || svc.price === undefined ? "Get a quote" : `${formatMoney(svc.price)}`}
                              </span>
                              <ArrowRight size={14} className="text-[#373461]" />
                            </div>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  <a href="/packages" className="mt-4 block text-center text-xs font-semibold text-[#373461] hover:underline sm:text-[13px]">
                    Compare all packages
                  </a>
                </div>
              )}

              {/* STEP: LOGIN */}
              {step === "login" && (
                <form onSubmit={handleLoginSubmit} className="mt-5 sm:mt-6">
                  <p className="mb-4 text-xs sm:text-[13px] text-[#0A1F1C]/55">
                    Sign in to continue registering <span className="font-semibold text-[#0A1F1C]/75">"{query}"</span> as a {entityLabel} {entity.sublabel}.
                  </p>

                  <div className="space-y-3.5">
                    <FloatingInput
                      id="login-email"
                      label="Email address"
                      type="email"
                      autoComplete="email"
                      inputRef={inputRef}
                      value={loginForm.data.email}
                      onChange={(e: any) => loginForm.setData("email", e.target.value)}
                      error={loginForm.errors.email}
                    />

                    <FloatingInput
                      id="login-password"
                      label="Password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={loginForm.data.password}
                      onChange={(e: any) => loginForm.setData("password", e.target.value)}
                      error={loginForm.errors.password}
                      rightSlot={
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#0A1F1C]/30 hover:text-[#0A1F1C]/60"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      }
                    />

                    <label className="flex items-center gap-2 text-xs sm:text-[13px] text-[#0A1F1C]/55">
                      <input
                        type="checkbox"
                        checked={loginForm.data.remember}
                        onChange={(e) => loginForm.setData("remember", e.target.checked)}
                        className="h-4 w-4 rounded border-[#0A1F1C]/20"
                      />
                      Remember me
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={loginForm.processing}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3 sm:py-3.5 text-sm sm:text-[15px] font-semibold text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                    style={{ background: entity.color }}
                  >
                    {loginForm.processing ? (
                      <><Loader2 size={16} className="animate-spin" /> Signing in…</>
                    ) : (
                      <><Lock size={15} /> Sign in & continue</>
                    )}
                  </button>

                  <p className="mt-3.5 text-center text-xs sm:text-[13px] text-[#0A1F1C]/45">
                    Don't have an account?{" "}
                    <button
                      type="button"
                      onClick={() => setStep("signup")}
                      className="font-semibold"
                      style={{ color: entity.color }}
                    >
                      Create one
                    </button>
                  </p>
                </form>
              )}

              {/* STEP: SIGNUP */}
              {step === "signup" && (
                <form onSubmit={handleSignupSubmit} className="mt-5 sm:mt-6">
                  <p className="mb-4 text-xs sm:text-[13px] text-[#0A1F1C]/55">
                    Create an account to continue registering <span className="font-semibold text-[#0A1F1C]/75">"{query}"</span> as a {entityLabel} {entity.sublabel}.
                  </p>

                  <div className="space-y-3.5">
                    <FloatingInput
                      id="signup-name"
                      label="Full name"
                      autoComplete="name"
                      inputRef={inputRef}
                      value={signupForm.data.name}
                      onChange={(e: any) => signupForm.setData("name", e.target.value)}
                      error={signupForm.errors.name}
                    />

                    <FloatingInput
                      id="signup-email"
                      label="Email address"
                      type="email"
                      autoComplete="email"
                      value={signupForm.data.email}
                      onChange={(e: any) => signupForm.setData("email", e.target.value)}
                      error={signupForm.errors.email}
                    />

                    <FloatingInput
                      id="signup-password"
                      label="Password"
                      type={showSignupPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={signupForm.data.password}
                      onChange={(e: any) => signupForm.setData("password", e.target.value)}
                      error={signupForm.errors.password}
                      rightSlot={
                        <button
                          type="button"
                          onClick={() => setShowSignupPassword((v) => !v)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#0A1F1C]/30 hover:text-[#0A1F1C]/60"
                          aria-label={showSignupPassword ? "Hide password" : "Show password"}
                        >
                          {showSignupPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      }
                    />

                    <FloatingInput
                      id="signup-password-confirm"
                      label="Confirm password"
                      type={showSignupPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={signupForm.data.password_confirmation}
                      onChange={(e: any) => signupForm.setData("password_confirmation", e.target.value)}
                      error={signupForm.errors.password_confirmation}
                    />

                    <label className="flex items-start gap-2.5 text-xs sm:text-[13px] text-[#0A1F1C]/60">
                      <input
                        type="checkbox"
                        checked={signupForm.data.terms}
                        onChange={(e) => signupForm.setData("terms", e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-[#0A1F1C]/25"
                      />
                      <span>
                        I agree to the{' '}
                        <a href="/terms-of-service" onClick={(e) => e.stopPropagation()} className="font-medium underline hover:text-[#0A1F1C]">Terms of Service</a>{' '}
                        and{' '}
                        <a href="/privacy-policy" onClick={(e) => e.stopPropagation()} className="font-medium underline hover:text-[#0A1F1C]">Privacy Policy</a>.
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={signupForm.processing}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3 sm:py-3.5 text-sm sm:text-[15px] font-semibold text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                    style={{ background: entity.color }}
                  >
                    {signupForm.processing ? (
                      <><Loader2 size={16} className="animate-spin" /> Creating account…</>
                    ) : (
                      <><Lock size={15} /> Create account & continue</>
                    )}
                  </button>

                  <p className="mt-3.5 text-center text-xs sm:text-[13px] text-[#0A1F1C]/45">
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => setStep("login")}
                      className="font-semibold"
                      style={{ color: entity.color }}
                    >
                      Sign in
                    </button>
                  </p>
                </form>
              )}

              {/* STEP: PAYMENT */}
              {step === "payment" && (
                <div className="mt-5 sm:mt-6">
                  {authedUser && (
                    <p className="mb-4 text-xs sm:text-[13px] text-[#0A1F1C]/55">
                      Signed in as <span className="font-semibold text-[#0A1F1C]/75">{authedUser.name || authedUser.email}</span>
                    </p>
                  )}

                  <div className="rounded-2xl border border-[#0A1F1C]/8 bg-[#FAFAF8] p-3.5 sm:p-4">
                    <div className="flex items-center justify-between text-xs sm:text-[13px]">
                      <span className="text-[#0A1F1C]/50">Business name</span>
                      <span className="font-semibold text-[#0A1F1C]">{payForm.data.business_name || query}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs sm:text-[13px]">
                      <span className="text-[#0A1F1C]/50">Entity type</span>
                      <span className="font-semibold text-[#0A1F1C]">{entityLabel} {entity.sublabel}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between border-t border-[#0A1F1C]/8 pt-2.5 text-xs sm:text-[14px]">
                      <span className="font-semibold text-[#0A1F1C]/70">Amount due</span>
                      <span className="font-serif text-base sm:text-lg font-bold" style={{ color: entity.color }}>{entity.price}</span>
                    </div>
                    <CurrencyNote className="mt-2" />
                  </div>

                  <form onSubmit={handlePaySubmit}>
                    <button
                      type="submit"
                      ref={inputRef}
                      disabled={payForm.processing}
                      className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3 sm:py-3.5 text-sm sm:text-[15px] font-semibold text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                      style={{ background: entity.color }}
                    >
                      {payForm.processing ? (
                        <><Loader2 size={16} className="animate-spin" /> Processing payment…</>
                      ) : (
                        <><CreditCard size={15} /> Pay {entity.price} with Paystack</>
                      )}
                    </button>
                  </form>

                  <p className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-[11px] text-[#0A1F1C]/35">
                    <ShieldCheck size={13} /> Secure payment · All CAC statutory fees included
                  </p>
                </div>
              )}
          </div>
        </div>
      </div>,
    document.body
  );
}

/* ══════════════════════════════════════════════════════════
   ENTITY TYPE CARD (selector)
══════════════════════════════════════════════════════════ */
function EntityCard({ entity, isActive, onClick }: { entity: any; isActive: boolean; onClick: () => void }) {
  const Icon = entity.icon;
  return (
    <button
      onClick={onClick}
      className="group relative flex flex-col items-start rounded-2xl border p-3.5 sm:p-4 text-left transition-all duration-200 shrink-0 w-[140px] sm:w-auto"
      style={{
        borderColor: isActive ? entity.color : "rgba(10,31,28,0.09)",
        background: isActive ? entity.color + "08" : "#FFFFFF",
        boxShadow: isActive ? `0 0 0 1px ${entity.color}` : "0 2px 8px rgba(10,31,28,0.05)",
      }}
    >
      {entity.badge && (
        <span
          className="absolute -top-2.5 right-2 sm:right-3 text-white rounded-full px-2 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wide"
          style={{ background: entity.color }}
        >
          {entity.badge}
        </span>
      )}
      <span
        className="mb-2.5 sm:mb-3 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl"
        style={{ background: entity.color + (isActive ? "20" : "10") }}
      >
        <Icon size={18} style={{ color: entity.color }} />
      </span>
      <p className="text-[12px] sm:text-[13px] font-bold leading-snug" style={{ color: isActive ? entity.color : "#0A1F1C" }}>
        {entity.label}
      </p>
      <p className="text-[11px] sm:text-[12px]" style={{ color: isActive ? entity.color + "aa" : "rgba(10,31,28,0.45)" }}>
        {entity.sublabel}
      </p>
      <div className="mt-2 flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-1.5">
        <span className="text-[11px] font-semibold" style={{ color: entity.color }}>{localizeNairaText(entity.price)}</span>        
        <span className="text-[10px] sm:text-[11px] text-[#0A1F1C]/40">{entity.timeline}</span>    
      </div>
    </button>
  );
}

/* ══════════════════════════════════════════════════════════
   ENTITY DETAIL PANEL
══════════════════════════════════════════════════════════ */
function EntityDetail({ entity }: { entity: any }) {
  const Icon = entity.icon;
  const [registerOpen, setRegisterOpen] = useState(false);
  const [modalStep, setModalStep] = useState("search");
  const [modalQuery, setModalQuery] = useState("");

  useEffect(() => {
    const resume = consumeResumeParams(entity.id);
    if (resume) {
      setModalQuery(resume.name);
      setModalStep("payment");
      setRegisterOpen(true);
    }
  }, [entity.id]);

  return (
    <>
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_340px]">
      {/* Left: description */}
      <div>
        <div className="flex items-start gap-3.5 sm:gap-4 mb-5">
          <span
            className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl shadow-sm"
            style={{ background: entity.color + "18" }}
          >
            <Icon size={24} style={{ color: entity.color }} />
          </span>
          <div>
            <p className="text-[11px] sm:text-[12px] font-bold uppercase tracking-widest" style={{ color: entity.color }}>
              {entity.label} {entity.sublabel}
            </p>
            <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#0A1F1C] leading-snug mt-1">
              {entity.heroLine}
            </h3>
          </div>
        </div>

        {entity.description.map((para: string, i: number) => (
          <p key={i} className="mb-4 text-sm sm:text-[15px] leading-relaxed text-[#0A1F1C]/65">{para}</p>
        ))}

        {entity.note && (
          <div className="mt-2 flex items-start gap-2.5 rounded-xl border border-[#0A1F1C]/8 bg-[#F7F5F0] px-3.5 py-3 sm:px-4">
            <Info size={15} className="mt-0.5 shrink-0 text-[#0A1F1C]/35" />
            <p className="text-xs sm:text-[13px] italic text-[#0A1F1C]/55">{localizeNairaText(entity.note)}</p>
          </div>
        )}

        <div className="mt-6">
          <p className="mb-3 text-[11px] sm:text-[12px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">Who this is for</p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {entity.whoFor.map((w: string) => (
              <li key={w} className="flex items-start gap-2 text-xs sm:text-[14px] text-[#0A1F1C]/70">
                <ChevronRight size={14} className="mt-0.5 shrink-0" style={{ color: entity.color }} />
                {w}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Right: includes + CTA */}
      <div className="flex flex-col gap-4">
        {/* Photo */}
        <div className="overflow-hidden rounded-2xl">
          <img
            src={entity.photo}
            alt={`${entity.label} ${entity.sublabel}`}
            className="h-40 sm:h-44 w-full object-cover"
          />
        </div>

        {/* Price + timing card */}
        <div
          className="rounded-2xl border p-4 sm:p-5"
          style={{ borderColor: entity.color + "30", background: entity.color + "06" }}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest" style={{ color: entity.color + "99" }}>
                All-inclusive price
              </p>
              <p className="font-serif text-2xl sm:text-3xl font-bold text-[#0A1F1C]">{localizeNairaText(entity.price)}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">Est. time</p>
              <div className="flex items-center gap-1.5 justify-end mt-1">
                <Clock size={14} style={{ color: entity.color }} />
                <p className="font-semibold text-xs sm:text-sm text-[#0A1F1C]">{entity.timeline}</p>
              </div>
            </div>
          </div>

          <button
            onClick={() => { setModalStep("search"); setModalQuery(""); setRegisterOpen(true); }}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-3 sm:py-3.5 text-sm sm:text-[15px] font-semibold text-white transition-all hover:opacity-90 active:scale-95"
            style={{ background: entity.color }}
          >
            Register now <ArrowRight size={15} />
          </button>
          <p className="mt-2.5 text-center text-[10px] sm:text-[11px] text-[#0A1F1C]/35">
            All CAC statutory fees included · No hidden charges
          </p>
        </div>

        {/* Includes */}
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 sm:p-5">
          <p className="mb-3.5 text-[11px] sm:text-[12px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">What's included</p>
          <ul className="space-y-2">
            {entity.includes.map((inc: string) => (
              <li key={inc} className="flex items-start gap-2 text-xs sm:text-[13px] text-[#0A1F1C]/65">
                <Check size={13} strokeWidth={2.5} className="mt-0.5 shrink-0" style={{ color: entity.color }} />
                {inc}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
    {registerOpen && (
      <RegisterModal entity={entity} initialQuery={modalQuery} initialStep={modalStep} onClose={() => setRegisterOpen(false)} />
    )}
    </>
  );
}

/* ══════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════ */
export default function RegisterBusinessPage() {
  const { sections } = usePage().props as any;
  const [bookCallOpen, setBookCallOpen] = useState(false);
  // "Start your registration" (the how-it-works CTA pair, alongside
  // "Speak to an advisor — free") opens the same OrderModal the header's
  // "Order a service" button and the footer CTA mount. No
  // initialSnapshot: this page sells every entity type, so the wizard
  // starts at its own intro/catalog step rather than jumping into a
  // pre-picked package the way pricing-section.jsx's per-card "Get
  // started" does via buildPackageSnapshot().
  const [orderModalOpen, setOrderModalOpen] = useState(false);

  const HERO = sections?.hero?.title ? sections.hero : DEFAULT_HERO;
  const STEPS = sections?.steps?.length ? sections.steps : DEFAULT_STEPS;
  const COMPARE_ROWS = sections?.compare_rows?.length ? sections.compare_rows : DEFAULT_COMPARE_ROWS;

  const DEFAULT_ENTITY_HEADING = {
    eyebrow: 'Choose your entity type',
    title: 'Which business structure is right for you?',
    subtitle: "Select an entity type below to see a full description, what's included, and the registration process.",
  };
  const ENTITY_HEADING = sections?.entity_heading?.title ? sections.entity_heading : DEFAULT_ENTITY_HEADING;

  const DEFAULT_STEPS_HEADING = {
    eyebrow: 'How it works',
    title: 'Five steps from search to certificate',
    subtitle: "Every Formation engagement follows the same transparent process — no surprises, no delays that weren't caused by the CAC.",
  };
  const STEPS_HEADING = sections?.steps_heading?.title ? sections.steps_heading : DEFAULT_STEPS_HEADING;

  const DEFAULT_COMPARE_HEADING = {
    eyebrow: 'Compare structures',
    title: 'Key differences at a glance',
    subtitle: 'Comparing the four most commonly registered entity types in Nigeria.',
  };
  const COMPARE_HEADING = sections?.compare_heading?.title ? sections.compare_heading : DEFAULT_COMPARE_HEADING;

  const [activeEntity, setActiveEntity] = useState(() => {
    if (typeof window === "undefined") return "business-name";
    return new URLSearchParams(window.location.search).get("entity") || "business-name";
  });
  const [compareOpen, setCompareOpen] = useState(false);

  const entity = ENTITY_TYPES.find((e) => e.id === activeEntity);

  return (
    <>
      <Head title="Business Registration - DAS Formation" />        

      <div className="font-sans antialiased pb-10 bg-white overflow-hidden">
        <ScrollMeter containerRef={null} />
        <Header3 />

        {/* HERO + NAME SEARCH */}
        <section className="relative overflow-hidden bg-gradient-to-r from-[#262444] to-[#16152b]">
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-10 sm:py-16 lg:px-10 lg:py-20">
            <AnimateOnScroll animation="fade-up">
              <div className="flex items-center gap-2 mb-4 sm:mb-5">
                <span className="h-px w-8 bg-white/60" />
                <span className="text-xs font-semibold uppercase tracking-widest text-white/60">{HERO.eyebrow}</span>
              </div>
              <h1 className="font-serif text-[1.75rem] sm:text-5xl lg:text-[3.75rem] leading-[1.12] sm:leading-[1.08] tracking-tight text-white max-w-3xl font-bold sm:font-normal">
                {HERO.title}
              </h1>   
            </AnimateOnScroll>

            {/* Name search */}
            <AnimateOnScroll animation="fade-up" delay={150}>
              <div className="mt-8 sm:mt-10 rounded-2xl sm:rounded-3xl border border-white/10 bg-white/5 p-4 sm:p-6 backdrop-blur-sm lg:p-8">
                <NameSearch />
              </div>
            </AnimateOnScroll>
          </div>
        </section>

        {/* ENTITY TYPE SELECTOR */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
          <AnimateOnScroll animation="fade-up">
            <SectionEyebrow label={ENTITY_HEADING.eyebrow} />
            <h2 className="mb-2 font-serif text-2xl sm:text-3xl lg:text-4xl text-[#0A1F1C] font-bold sm:font-semibold">
              {ENTITY_HEADING.title}
            </h2>
            <p className="mb-8 sm:mb-10 max-w-xl text-sm sm:text-[15px] text-[#0A1F1C]/55">
              {ENTITY_HEADING.subtitle}
            </p>
          </AnimateOnScroll>

          {/* Entity horizontal scroll / grid */}
          <AnimateOnScroll animation="fade-up" delay={100}>
            <div className="flex overflow-x-auto pb-4 gap-3 sm:grid sm:grid-cols-4 lg:grid-cols-8 sm:overflow-visible sm:pb-0 mb-8 sm:mb-10 no-scrollbar">
              {ENTITY_TYPES.map((et) => (
                <EntityCard
                  key={et.id}
                  entity={et}
                  isActive={activeEntity === et.id}
                  onClick={() => setActiveEntity(et.id)}
                />
              ))}
            </div>
          </AnimateOnScroll>

          {/* Entity detail panel */}
          {entity && (
            <AnimateOnScroll animation="zoom-in" key={entity.id}>
              <div className="rounded-2xl sm:rounded-3xl border border-[#0A1F1C]/8 bg-white p-5 sm:p-7 shadow-sm transition-all duration-200 lg:p-9">
                <EntityDetail entity={entity} />
              </div>
            </AnimateOnScroll>
          )}
        </section>

        {/* HOW TO REGISTER — STEPS */}
        <section className="bg-gray-800">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
            <AnimateOnScroll animation="fade-up">
              <SectionEyebrow light label={STEPS_HEADING.eyebrow} />
              <h2 className="mb-3 font-serif text-2xl sm:text-3xl lg:text-4xl text-white font-bold sm:font-semibold">
                {STEPS_HEADING.title}
              </h2>
              <p className="mb-10 sm:mb-14 max-w-xl text-sm sm:text-[15px] text-white/55">
                {STEPS_HEADING.subtitle}
              </p>
            </AnimateOnScroll>

            {/* Desktop Timeline */}
            <div className="relative hidden lg:block">
              <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white/10" />

              <div className="space-y-12">
                {STEPS.map((step, i) => {
                  const isLeft = i % 2 === 0;
                  return (
                    <AnimateOnScroll
                      key={step.number}
                      animation={isLeft ? "fade-right" : "fade-left"}
                      delay={i * 100}
                    >
                      <div className="grid grid-cols-2 gap-10 items-center">
                        {isLeft ? (
                          <>
                            <div className="pr-14 text-right">
                              <span className="font-serif text-sm font-bold" style={{ color: step.color }}>{step.number}</span>
                              <h3 className="mt-1 font-serif text-xl font-semibold text-white">{step.title}</h3>
                              <p className="mt-2 text-[14px] leading-relaxed text-white/55">{step.body}</p>
                              <p className="mt-3 text-[12px] italic text-white/40">💡 {step.tip}</p>
                            </div>
                            <div className="relative pl-14">
                              <div className="absolute left-0 top-1.5 h-4 w-4 -translate-x-1/2 rounded-full border-2 ring-4 ring-gray-800"
                                style={{ borderColor: step.color, background: "#ffffff" }} />
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="relative pr-14">
                              <div className="absolute right-0 top-1.5 h-4 w-4 translate-x-1/2 rounded-full border-2 ring-4 ring-gray-800"
                                style={{ borderColor: step.color, background: "#ffffff" }} />
                            </div>
                            <div className="pl-14">
                              <span className="font-serif text-sm font-bold" style={{ color: step.color }}>{step.number}</span>
                              <h3 className="mt-1 font-serif text-xl font-semibold text-white">{step.title}</h3>
                              <p className="mt-2 text-[14px] leading-relaxed text-white/55">{step.body}</p>
                              <p className="mt-3 text-[12px] italic text-white/40">💡 {step.tip}</p>
                            </div>
                          </>
                        )}
                      </div>
                    </AnimateOnScroll>
                  );
                })}
              </div>
            </div>

            {/* Mobile Timeline */}
            <div className="space-y-0 lg:hidden">
              {STEPS.map((step, i) => (
                <AnimateOnScroll key={step.number} animation="fade-up" delay={i * 80}>
                  <div className="flex gap-4 sm:gap-5">
                    <div className="flex flex-col items-center">
                      <div className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full border-2 ring-4 ring-gray-800 font-serif text-xs sm:text-sm font-bold"
                        style={{ borderColor: step.color, color: step.color, background: "#ffffff" }}>
                        {step.number}
                      </div>
                      {i < STEPS.length - 1 && (
                        <div className="mt-1 w-px flex-1 bg-white/10" style={{ minHeight: "2.5rem" }} />
                      )}
                    </div>
                    <div className="pb-8">
                      <h3 className="font-serif text-base sm:text-lg font-semibold text-white">{step.title}</h3>
                      <p className="mt-1.5 text-xs sm:text-[14px] leading-relaxed text-white/55">{step.body}</p>
                      <p className="mt-2 text-[11px] sm:text-[12px] italic text-white/40">💡 {step.tip}</p>
                    </div>
                  </div>
                </AnimateOnScroll>
              ))}
            </div>

            <AnimateOnScroll animation="zoom-in" delay={200}>
              <div className="mt-10 sm:mt-14 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => setOrderModalOpen(true)}
                  className="w-full sm:w-auto flex cursor-pointer items-center justify-center gap-2 rounded-full bg-blue-500 px-7 py-3.5 text-sm sm:text-[15px] font-semibold text-white hover:bg-blue-600 transition-colors"
                >
                  Start your registration <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setBookCallOpen(true)}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-full border border-white/20 px-7 py-3.5 text-sm sm:text-[15px] font-medium text-white hover:bg-white/10 transition-colors"
                >
                  <Phone size={15} /> Speak to an advisor — free
                </button>
              </div>
            </AnimateOnScroll>
          </div>
        </section>

        {/* COMPARISON TABLE */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
          <AnimateOnScroll animation="fade-up">
            <SectionEyebrow label={COMPARE_HEADING.eyebrow} />
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl text-[#0A1F1C] font-bold sm:font-semibold">
                  {COMPARE_HEADING.title}
                </h2>
                <p className="mt-2 text-sm sm:text-[15px] text-[#0A1F1C]/55">
                  {COMPARE_HEADING.subtitle}
                </p>
              </div>
              <button
                onClick={() => setCompareOpen(v => !v)}
                className="self-start sm:self-auto flex shrink-0 items-center gap-2 rounded-full border border-[#0A1F1C]/10 bg-white px-4 py-2 text-xs sm:text-[13px] font-semibold text-[#0A1F1C]/70 shadow-sm transition hover:border-blue-500/30 hover:text-blue-600"
              >
                <ChevronDown size={15} className="transition-transform duration-300"
                  style={{ transform: compareOpen ? "rotate(0)" : "rotate(180deg)" }} />
                {compareOpen ? "Show" : "Hide"} comparison
              </button>
            </div>
          </AnimateOnScroll>

          <div style={{ display: "grid", gridTemplateRows: compareOpen ? "0fr" : "1fr", transition: "grid-template-rows 0.4s ease" }}>
            <div style={{ overflow: "hidden" }}>
              <div className="mt-2 overflow-x-auto rounded-2xl sm:rounded-3xl border border-[#0A1F1C]/8 bg-white shadow-sm">
                <div className="min-w-[650px]">
                  {/* Table header */}
                  <div className="grid grid-cols-[1.4fr_repeat(4,_1fr)] border-b border-[#0A1F1C]/8 bg-[#FAFAF8]">
                    <div className="px-4 sm:px-5 py-3.5 sm:py-4 text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/40">Feature</div>
                    {[
                      { label: "Business Name", color: "#373461" },
                      { label: "Private Ltd",   color: "#373461" },
                      { label: "LLP",           color: "#373461" },
                      { label: "NGO/Trustee",   color: "#373461" },
                    ].map((col) => (
                      <div key={col.label} className="border-l border-[#0A1F1C]/6 px-3 sm:px-4 py-3.5 sm:py-4 text-center">
                        <p className="text-xs sm:text-[13px] font-bold" style={{ color: col.color }}>{col.label}</p>
                      </div>
                    ))}
                  </div>

                  {/* Table Rows */}
                  {COMPARE_ROWS.map((row, ri) => (
                    <div
                      key={row.attribute}
                      className="grid grid-cols-[1.4fr_repeat(4,_1fr)] border-b border-[#0A1F1C]/4 last:border-0"
                      style={{ background: ri % 2 === 0 ? "#FFFFFF" : "#FAFAF8" }}
                    >
                      <div className="px-4 sm:px-5 py-3 sm:py-3.5 text-xs sm:text-[13px] font-medium text-[#0A1F1C]/70">{row.attribute}</div>
                      {[row.bn, row.ltd, row.llp, row.ngo].map((val, ci) => (
                        <div key={ci} className="flex items-center justify-center border-l border-[#0A1F1C]/5 px-3 sm:px-4 py-3 sm:py-3.5 text-center">
                          <span className={`text-xs sm:text-[13px] ${val.startsWith("✓") ? "font-semibold text-[#373461]" : val.startsWith("✗") ? "font-semibold text-[#B3401F]" : "text-[#0A1F1C]/65"}`}>
                            {localizeNairaText(val)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {compareOpen && (
            <p className="mt-3 text-center text-xs sm:text-[13px] text-[#0A1F1C]/35">
              Click "Show comparison" to see all 10 features compared across the four main entity types.
            </p>
          )}
        </section>
      </div>

      <CTAFooter />

      {bookCallOpen && <BookCallModal onClose={() => setBookCallOpen(false)} />}
      {orderModalOpen && <OrderModal onClose={() => setOrderModalOpen(false)} />}
    </>
  );
}