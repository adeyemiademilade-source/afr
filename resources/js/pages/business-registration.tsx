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
import { checkBusinessNameAvailability } from "../lib/checkBusinessName";

/**
 * Formation — Register a Business Page
 * 8 entity types with full descriptions · name search · step-by-step guide · comparison table
 */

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
   REGISTRATION STEPS
══════════════════════════════════════════════════════════ */
const STEPS = [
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
const COMPARE_ROWS = [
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
function SectionEyebrow({ light, label }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <span className="h-px w-8 bg-gray-300"  />
      <span className="text-xs font-semibold uppercase tracking-widest text-gray-300">
        {label}
      </span>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   NAME SEARCH COMPONENT
══════════════════════════════════════════════════════════ */
/**
 * After a redirect back from login/register mid-registration (see
 * RegisterModal's redirect_to), the URL carries continue/entity/name
 * params so the matching modal can reopen at the payment step instead of
 * losing progress. Reads them once and strips them from the URL
 * immediately, so re-renders, back/forward navigation, or a page refresh
 * don't re-trigger the resume. Returns null if these params aren't
 * present or don't belong to this entity.
 */
export function consumeResumeParams(entityId) {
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

function NameSearch() {
  const [query, setQuery] = useState("");
  const [state, setState] = useState("idle"); // idle | checking | available | taken | error
  const [registerOpen, setRegisterOpen] = useState(false);
  const [modalStep, setModalStep] = useState("search");
  const timerRef = useRef(null);
  const abortRef = useRef(null);

  // ENTITY_TYPES is defined further down in this same file — same
  // default used by hero.jsx's standalone version of this search.
  const defaultEntity = ENTITY_TYPES.find((e) => e.id === "business-name") || ENTITY_TYPES[0];

  useEffect(() => {
    const resume = consumeResumeParams(defaultEntity.id);
    if (resume) {
      setQuery(resume.name);
      setModalStep("payment");
      setRegisterOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      clearTimeout(timerRef.current);
      abortRef.current?.abort();
    };
  }, []);

  function runCheck(val) {
    setState("checking");
    clearTimeout(timerRef.current);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    (async () => {
      try {
        const result = await checkBusinessNameAvailability(val.trim(), { signal: controller.signal });
        setState(result.available ? "available" : "taken");
      } catch (err) {
        if (err.name === "AbortError" || err.name === "CanceledError") return;
        setState("error");
      }
    })();
  }

  function handleChange(e) {
    const val = e.target.value;
    setQuery(val);

    clearTimeout(timerRef.current);
    abortRef.current?.abort();

    if (!val.trim() || val.trim().length < 3) { setState("idle"); return; }

    setState("checking");
    timerRef.current = setTimeout(() => runCheck(val), 450);
  }

  const STATUS = {
    idle:      null,
    checking:  { text: "Checking CAC register…",                  color: "#ffffff", dot: "animate-pulse bg-gray-400" },
    available: { text: `"${query}" appears to be available`,      color: "#ffffff",              dot: "bg-[#0B6E4F]"             },
    taken:     { text: `"${query}" is already registered`,        color: "#fffeee",              dot: "bg-[#B3401F]"             },
    error:     { text: "Couldn't reach the CAC register — try again", color: "#ffffff",           dot: "bg-[#B3401F]"             },
  };

  const status = STATUS[state];

  function handleSearchClick() {
    if (!query.trim()) {
      document.getElementById("name-search")?.focus();
      return;
    }
    setModalStep("search");
    setRegisterOpen(true);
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
            onChange={handleChange}
            placeholder="e.g. Adaeze Foods Limited"
            className="w-full rounded-xl border border-white/15 bg-white/10 py-4 pl-11 pr-4 text-[15px] text-white placeholder:text-white/30 outline-none backdrop-blur-sm transition focus:border-blue-500bg-blue-500/60 focus:ring-2 focus:ring-blue-500bg-blue-500/20"
          />
        </div>
        <button
          onClick={handleSearchClick}
          className="shrink-0 rounded-xl bg-blue-500 px-6 py-4 text-[15px] font-semibold text-white transition-all hover:bg-blue-600 active:scale-95"
        >
          Search name
        </button>
      </div>

      {/* Status */}
      <div className="mt-3 min-h-[24px]">
        {status && (
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${status.dot}`} />
            <p className="text-[14px] font-medium" style={{ color: status.color }}>{status.text}</p>
            {state === "available" && (
              <button
                onClick={() => { setModalStep("search"); setRegisterOpen(true); }}
                className="ml-2 rounded-full bg-blue-500 px-3 py-0.5 text-[12px] font-semibold text-white transition hover:bg-blue-600"
              >
                Register this name →
              </button>
            )}
            {state === "error" && (
              <button
                onClick={() => runCheck(query)}
                className="ml-2 text-[12px] font-semibold text-blue-500 hover:text-blue-600"
              >
                Try again
              </button>
            )}
          </div>
        )}
      </div>

      <p className="mt-2 text-[12px] text-white/30">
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
   Label starts centered inside the field, floats up into the
   border on focus or once the field has a value.
══════════════════════════════════════════════════════════ */
function FloatingInput({
  id, label, type = "text", value, onChange, error,
  icon: IconCmp, rightSlot, inputRef, autoComplete,
}) {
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
          className={`peer w-full rounded-xl border pt-6 pb-2.5 text-[15px] text-[#0A1F1C] outline-none transition ${
            IconCmp ? "pl-11" : "pl-4"
          } ${rightSlot ? "pr-11" : "pr-4"} ${
            error
              ? "border-[#B3401F]/40 bg-[#FBF2EF] focus:border-[#B3401F] focus:ring-2 focus:ring-[#B3401F]/15"
              : "border-[#0A1F1C]/12 bg-[#FAFAF8] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          }`}
        />
        <label
          htmlFor={id}
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-[15px] text-[#0A1F1C]/40 transition-all duration-150 ${
            IconCmp ? "left-11" : "left-4"
          } peer-focus:top-3.5 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:font-semibold peer-focus:text-blue-600 peer-[:not(:placeholder-shown)]:top-3.5 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:font-semibold peer-[:not(:placeholder-shown)]:text-[#0A1F1C]/50`}
        >
          {label}
        </label>
        {rightSlot}
      </div>
      {error && <p className="mt-1.5 text-[12px] font-medium text-[#B3401F]">{error}</p>}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   REGISTER MODAL — per-category name search popup
══════════════════════════════════════════════════════════ */
export function RegisterModal({ entity, onClose, initialQuery = "", initialStep = "search" }) {
  const Icon = entity.icon;

  // Resolve auth state from Inertia shared props (Laravel Breeze/Jetstream convention).
  // Adjust this if your app shares the authenticated user under a different prop key.
  const page = usePage();
  const isAuthenticated = !!page?.props?.auth?.user;
  const authedUser = page?.props?.auth?.user;

  // step: "search" -> "login" | "signup" -> "payment"
  const [step, setStep] = useState(initialStep);
  const [query, setQuery] = useState(initialQuery);
  const [nameState, setNameState] = useState("idle"); // idle | checking | available | taken
  const [showPassword, setShowPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const timerRef = useRef(null);
  const abortRef = useRef(null);
  const inputRef = useRef(null);

  const loginForm = useForm({ email: "", password: "", remember: false, redirect_to: "" });
  const signupForm = useForm({ name: "", email: "", password: "", password_confirmation: "", terms: false, redirect_to: "" });
  const payForm = useForm({ entity_id: entity.id, business_name: "" });

  useEffect(() => {
    function handleKey(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    // Lock background scroll while modal is open
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Autofocus the relevant input for the current step
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = prevOverflow;
      clearTimeout(t);
    };
  }, [onClose, step]);

  // Clean up any in-flight request/timer on unmount
  useEffect(() => {
    return () => {
      clearTimeout(timerRef.current);
      abortRef.current?.abort();
    };
  }, []);

  // If the modal was opened with a name already typed into the hero search,
  // re-run the availability check here so the "search" step isn't blank.
  // Skipped when resuming straight at the payment step (post-login/signup
  // redirect) — the name was already accepted before the redirect, and
  // payForm.business_name is set directly below instead.
  useEffect(() => {
    if (initialStep === "payment") {
      if (initialQuery) payForm.setData("business_name", initialQuery);
      return;
    }
    if (!initialQuery || initialQuery.trim().length < 3) return;
    runCheck(initialQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runCheck(val) {
    setNameState("checking");
    clearTimeout(timerRef.current);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await checkBusinessNameAvailability(val.trim(), { signal: controller.signal, entityType: entity.id });
      setNameState(result.available ? "available" : "taken");
    } catch (err) {
      if (err.name === "AbortError" || err.name === "CanceledError") return;
      setNameState("error");
    }
  }

  function handleChange(e) {
    const val = e.target.value;
    setQuery(val);
    clearTimeout(timerRef.current);
    abortRef.current?.abort();
    if (!val.trim() || val.trim().length < 3) { setNameState("idle"); return; }
    setNameState("checking");
    timerRef.current = setTimeout(() => runCheck(val), 450);
  }

  function resolveRoute(name, fallback) {
    // Uses Ziggy's global `route()` helper if present, otherwise falls back to a plain path.
    return typeof route === "function" ? route(name) : fallback;
  }

  // Backend redirects here after login/register (see LoginResponse /
  // RegisterResponse honoring redirect_to). The continue/entity/name
  // params let this same page reopen the modal at the payment step
  // instead of losing progress — see consumeResumeParams above.
  function buildResumeUrl() {
    const params = new URLSearchParams(window.location.search);
    params.set("continue", "1");
    params.set("entity", entity.id);
    params.set("name", query);
    return window.location.pathname + "?" + params.toString();
  }

  function handleContinue() {
    payForm.setData("business_name", query);
    setStep(isAuthenticated ? "payment" : "login");
  }

  function handleLoginSubmit(e) {
    e.preventDefault();
    // Sent explicitly rather than relying on Laravel's session-based
    // back()/previous-URL tracking, which can point at a stale page
    // from earlier browsing in the same session (e.g. an admin page
    // visited before this login) and cause a false 403 on redirect.
    // transform() registers a callback applied at submit time — it
    // returns void, not the form object, so it can't be chained with
    // .post() (that was the bug: calling .post() on undefined).
    loginForm.transform((data) => ({
      ...data,
      redirect_to: buildResumeUrl(),
    }));
    loginForm.post(resolveRoute("login", "/login"), {
      preserveScroll: true,
      preserveState: true,
      // Tells the backend this is an in-modal auth flow, so it should redirect
      // back to this page instead of the default post-login destination (e.g. dashboard).
      headers: { "X-Inline-Auth": "true" },
      onSuccess: () => setStep("payment"),
    });
  }

  function handleSignupSubmit(e) {
    e.preventDefault();
    signupForm.transform((data) => ({
      ...data,
      redirect_to: buildResumeUrl(),
    }));
    signupForm.post(resolveRoute("register", "/register"), {
      preserveScroll: true,
      preserveState: true,
      // Same as above: prevents the default post-registration redirect to the
      // dashboard so the modal can carry the person straight to payment.
      headers: { "X-Inline-Auth": "true" },
      onSuccess: () => setStep("payment"),
    });
  }

  function handlePaySubmit(e) {
    e.preventDefault();
    // Wire this route to your Paystack (or other) payment-initiation endpoint.
    payForm.post(resolveRoute("registrations.pay", "/registrations/pay"), {
      preserveScroll: true,
    });
  }

  const STATUS = {
    idle:      null,
    checking:  { text: "Checking CAC register…",              color: "rgba(10,31,28,0.45)", dot: "animate-pulse bg-gray-400" },
    available: { text: `"${query}" appears to be available`,  color: "#0B6E4F",             dot: "bg-[#0B6E4F]"             },
    taken:     { text: `"${query}" is already registered`,     color: "#B3401F",             dot: "bg-[#B3401F]"             },
    error:     { text: "Couldn't reach the CAC register — try again", color: "#B3401F",      dot: "bg-[#B3401F]"             },
  };
  const status = STATUS[nameState];

  const STEP_META = {
    search:  { title: "Search a name to begin your registration" },
    login:   { title: "Sign in to continue your registration" },
    signup:  { title: "Create an account to continue your registration" },
    payment: { title: "Complete payment to finish your registration" },
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onMouseDown={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-[#0A1F1C]/60 backdrop-blur-sm" />

      {/* Modal card */}
        <div
          className="relative w-full max-w-lg rounded-3xl bg-white p-1 shadow-2xl "
          onMouseDown={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label={`Register ${entity.label} ${entity.sublabel}`}
        >
          <div className="overflow-y-auto p-6 max-h-[96vh]">
            {/* Close button */}
              <button
                onClick={onClose}
                aria-label="Close"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-[#0A1F1C]/40 transition hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C]"
              >
                <X size={18} />
              </button>

              {/* Back button for login/payment steps */}
              {step !== "search" && (
                <button
                  onClick={() => setStep("search")}
                  aria-label="Back"
                  className="absolute left-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-[#0A1F1C]/40 transition hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C]"
                >
                  <ArrowLeft size={18} />
                </button>
              )}

              {/* Header */}
              <div className={`flex items-start gap-4 pr-8 ${step !== "search" ? "pl-8" : ""}`}>
                <span
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
                  style={{ background: entity.color + "18" }}
                >
                  <Icon size={22} style={{ color: entity.color }} />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: entity.color }}>
                    {entity.label} {entity.sublabel}
                  </p>
                  <h3 className="mt-1 font-serif text-xl font-semibold text-[#0A1F1C] leading-snug">
                    {STEP_META[step].title}
                  </h3>
                </div>
              </div>

              {/* Price / timeline chips */}
              <div className="mt-4 flex items-center gap-3">
                <span
                  className="rounded-full px-3 py-1 text-[12px] font-semibold"
                  style={{ background: entity.color + "10", color: entity.color }}
                >
                  {entity.price}
                </span>
                <span className="flex items-center gap-1.5 rounded-full bg-[#0A1F1C]/5 px-3 py-1 text-[12px] font-medium text-[#0A1F1C]/55">
                  <Clock size={12} /> {entity.timeline}
                </span>
              </div>

              {/* ── STEP: SEARCH ── */}
              {step === "search" && (
                <>
                  <div className="mt-6">
                    <FloatingInput
                      id="register-modal-search"
                      label="Proposed business name"
                      icon={Search}
                      inputRef={inputRef}
                      value={query}
                      onChange={handleChange}
                    />

                    <div className="mt-3 min-h-[24px]">
                      {status && (
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${status.dot}`} />
                          <p className="text-[13px] font-medium" style={{ color: status.color }}>{status.text}</p>
                          {nameState === "error" && (
                            <button
                              onClick={() => runCheck(query)}
                              className="text-[12px] font-semibold text-blue-500 hover:text-blue-600"
                            >
                              Try again
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <p className="mt-1 text-[12px] text-[#0A1F1C]/35">
                      Searches the live CAC database · Results are indicative and subject to final CAC review
                    </p>
                  </div>

                  <button
                    onClick={handleContinue}
                    disabled={nameState !== "available"}
                    className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-[15px] font-semibold text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                    style={{ background: entity.color }}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="shrink-0">Continue with "</span>
                      <span className="min-w-0 truncate" title={query}>{query || "…"}</span>
                      <span className="shrink-0">"</span>
                    </span>
                    <ArrowRight size={15} className="shrink-0" />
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
                      All CAC statutory fees for {entity.label} {entity.sublabel} are included · No hidden charges
                    </p>
                  )}
                </>
              )}

              {/* ── STEP: LOGIN ── */}
              {step === "login" && (
                <form onSubmit={handleLoginSubmit} className="mt-6">
                  <p className="mb-4 text-[13px] text-[#0A1F1C]/55">
                    Sign in to continue registering <span className="font-semibold text-[#0A1F1C]/75">"{query}"</span> as a {entity.label} {entity.sublabel}.
                  </p>

                  <div className="space-y-3.5">
                    <FloatingInput
                      id="login-email"
                      label="Email address"
                      type="email"
                      autoComplete="email"
                      inputRef={inputRef}
                      value={loginForm.data.email}
                      onChange={(e) => loginForm.setData("email", e.target.value)}
                      error={loginForm.errors.email}
                    />

                    <FloatingInput
                      id="login-password"
                      label="Password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={loginForm.data.password}
                      onChange={(e) => loginForm.setData("password", e.target.value)}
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

                    <label className="flex items-center gap-2 text-[13px] text-[#0A1F1C]/55">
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
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-semibold text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                    style={{ background: entity.color }}
                  >
                    {loginForm.processing ? (
                      <><Loader2 size={16} className="animate-spin" /> Signing in…</>
                    ) : (
                      <><Lock size={15} /> Sign in & continue</>
                    )}
                  </button>

                  <p className="mt-3.5 text-center text-[13px] text-[#0A1F1C]/45">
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

              {/* ── STEP: SIGNUP ── */}
              {step === "signup" && (
                <form onSubmit={handleSignupSubmit} className="mt-6 overflow-y-auto">
                  <p className="mb-4 text-[13px] text-[#0A1F1C]/55">
                    Create an account to continue registering <span className="font-semibold text-[#0A1F1C]/75">"{query}"</span> as a {entity.label} {entity.sublabel}.
                  </p>

                  {(() => {
                    const knownFields = ["name", "email", "password", "password_confirmation", "terms"];
                    const otherErrors = Object.entries(signupForm.errors).filter(
                      ([field]) => !knownFields.includes(field)
                    );
                    if (otherErrors.length === 0) return null;
                    return (
                      <div className="mb-4 rounded-lg bg-[#B3401F]/8 px-3.5 py-2.5 text-[13px] text-[#B3401F]">
                        {otherErrors.map(([field, message]) => (
                          <p key={field}>{String(message)}</p>
                        ))}
                      </div>
                    );
                  })()}

                  <div className="space-y-3.5">
                    <FloatingInput
                      id="signup-name"
                      label="Full name"
                      autoComplete="name"
                      inputRef={inputRef}
                      value={signupForm.data.name}
                      onChange={(e) => signupForm.setData("name", e.target.value)}
                      error={signupForm.errors.name}
                    />

                    <FloatingInput
                      id="signup-email"
                      label="Email address"
                      type="email"
                      autoComplete="email"
                      value={signupForm.data.email}
                      onChange={(e) => signupForm.setData("email", e.target.value)}
                      error={signupForm.errors.email}
                    />

                    <FloatingInput
                      id="signup-password"
                      label="Password"
                      type={showSignupPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={signupForm.data.password}
                      onChange={(e) => signupForm.setData("password", e.target.value)}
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
                      onChange={(e) => signupForm.setData("password_confirmation", e.target.value)}
                      error={signupForm.errors.password_confirmation}
                    />

                    <label className="flex items-start gap-2.5 text-[13px] text-[#0A1F1C]/60">
                      <input
                        type="checkbox"
                        checked={signupForm.data.terms}
                        onChange={(e) => signupForm.setData("terms", e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-[#0A1F1C]/25"
                      />
                      <span>
                        I agree to the Terms of Service and Privacy Policy.
                      </span>
                    </label>
                    {signupForm.errors.terms && (
                      <p className="text-[12.5px] font-medium text-[#B3401F]">
                        {signupForm.errors.terms}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={signupForm.processing}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-semibold text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                    style={{ background: entity.color }}
                  >
                    {signupForm.processing ? (
                      <><Loader2 size={16} className="animate-spin" /> Creating account…</>
                    ) : (
                      <><Lock size={15} /> Create account & continue</>
                    )}
                  </button>

                  <p className="mt-3.5 text-center text-[13px] text-[#0A1F1C]/45">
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

              {/* ── STEP: PAYMENT ── */}
              {step === "payment" && (
                <div className="mt-6">
                  {authedUser && (
                    <p className="mb-4 text-[13px] text-[#0A1F1C]/55">
                      Signed in as <span className="font-semibold text-[#0A1F1C]/75">{authedUser.name || authedUser.email}</span>
                    </p>
                  )}

                  <div className="rounded-2xl border border-[#0A1F1C]/8 bg-[#FAFAF8] p-4">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-[#0A1F1C]/50">Business name</span>
                      <span className="font-semibold text-[#0A1F1C]">{payForm.data.business_name || query}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[13px]">
                      <span className="text-[#0A1F1C]/50">Entity type</span>
                      <span className="font-semibold text-[#0A1F1C]">{entity.label} {entity.sublabel}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between border-t border-[#0A1F1C]/8 pt-2.5 text-[14px]">
                      <span className="font-semibold text-[#0A1F1C]/70">Amount due</span>
                      <span className="font-serif text-lg font-bold" style={{ color: entity.color }}>{entity.price}</span>
                    </div>
                  </div>

                  <form onSubmit={handlePaySubmit}>
                    <button
                      type="submit"
                      ref={inputRef}
                      disabled={payForm.processing}
                      className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-semibold text-white transition-all enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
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
      className="group relative flex flex-col items-start rounded-2xl border p-4 text-left transition-all duration-200"
      style={{
        borderColor: isActive ? entity.color : "rgba(10,31,28,0.09)",
        background: isActive ? entity.color + "08" : "#FFFFFF",
        boxShadow: isActive ? `0 0 0 1px ${entity.color}` : "0 2px 8px rgba(10,31,28,0.05)",
        transform: isActive ? "none" : undefined,
      }}
    >
      {entity.badge && (
        <span
          className="absolute -top-2.5 right-3 text-white rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
          style={{ background: entity.color }}
        >
          {entity.badge}
        </span>
      )}
      <span
        className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl"
        style={{ background: entity.color + (isActive ? "20" : "10") }}
      >
        <Icon size={18} style={{ color: entity.color }} />
      </span>
      <p className="text-[13px] font-bold leading-snug" style={{ color: isActive ? entity.color : "#0A1F1C" }}>
        {entity.label}
      </p>
      <p className="text-[12px]" style={{ color: isActive ? entity.color + "aa" : "rgba(10,31,28,0.45)" }}>
        {entity.sublabel}
      </p>
      <div className="mt-2 flex items-center gap-1.5">
        <span className="text-[11px] font-semibold" style={{ color: entity.color }}>{entity.price}</span>        
      </div>
      <div className="mt-2 flex items-center gap-1.5">
        <span className="text-[11px] text-[#0A1F1C]/35">- {entity.timeline}</span>    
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entity.id]);

  return (
    <>
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
      {/* Left: description */}
      <div>
        <div className="flex items-start gap-4 mb-5">
          <span
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-sm"
            style={{ background: entity.color + "18" }}
          >
            <Icon size={26} style={{ color: entity.color }} />
          </span>
          <div>
            <p className="text-[12px] font-bold uppercase tracking-widest" style={{ color: entity.color }}>
              {entity.label} {entity.sublabel}
            </p>
            <h3 className="font-serif text-2xl font-semibold text-[#0A1F1C] leading-snug mt-1">
              {entity.heroLine}
            </h3>
          </div>
        </div>

        {entity.description.map((para, i) => (
          <p key={i} className="mb-4 text-[15px] leading-relaxed text-[#0A1F1C]/65">{para}</p>
        ))}

        {entity.note && (
          <div className="mt-2 flex items-start gap-2.5 rounded-xl border border-[#0A1F1C]/8 bg-[#F7F5F0] px-4 py-3">
            <Info size={15} className="mt-0.5 shrink-0 text-[#0A1F1C]/35" />
            <p className="text-[13px] italic text-[#0A1F1C]/55">{entity.note}</p>
          </div>
        )}

        <div className="mt-6">
          <p className="mb-3 text-[12px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">Who this is for</p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {entity.whoFor.map((w) => (
              <li key={w} className="flex items-start gap-2 text-[14px] text-[#0A1F1C]/70">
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
            className="h-44 w-full object-cover"
          />
        </div>

        {/* Price + timing card */}
        <div
          className="rounded-2xl border p-5"
          style={{ borderColor: entity.color + "30", background: entity.color + "06" }}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: entity.color + "99" }}>
                All-inclusive price
              </p>
              <p className="font-serif text-3xl font-bold text-[#0A1F1C]">{entity.price}</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">Est. time</p>
              <div className="flex items-center gap-1.5 justify-end mt-1">
                <Clock size={14} style={{ color: entity.color }} />
                <p className="font-semibold text-[#0A1F1C]">{entity.timeline}</p>
              </div>
            </div>
          </div>

          <button
            onClick={() => { setModalStep("search"); setModalQuery(""); setRegisterOpen(true); }}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-semibold text-white transition-all hover:opacity-90 active:scale-95"
            style={{ background: entity.color }}
          >
            Register now <ArrowRight size={15} />
          </button>
          <p className="mt-2.5 text-center text-[11px] text-[#0A1F1C]/35">
            All CAC statutory fees included · No hidden charges
          </p>
        </div>

        {/* Includes */}
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-5">
          <p className="mb-3.5 text-[12px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">What's included</p>
          <ul className="space-y-2">
            {entity.includes.map((inc) => (
              <li key={inc} className="flex items-start gap-2 text-[13px] text-[#0A1F1C]/65">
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
  const [mobileMenu, setMobileMenu] = useState(false);
  const [activeEntity, setActiveEntity] = useState(() => {
    if (typeof window === "undefined") return "business-name";
    // Peek only (don't clear) — EntityDetail's own resume effect consumes
    // these params once it mounts for the matching entity.
    return new URLSearchParams(window.location.search).get("entity") || "business-name";
  });
  const [compareOpen, setCompareOpen] = useState(false);

  const entity = ENTITY_TYPES.find((e) => e.id === activeEntity);

  return (
    <>

        <Head title="Business Registration - DAS Formation" />        

        <div className="font-sans antialiased pb-10 bg-white">

            <ScrollMeter containerRef={null} />
            <Header3 />


      {/* ── Nav ── */}
      

      {/* ════════════════════════════
          HERO + NAME SEARCH
      ════════════════════════════ */}
      <section className="relative overflow-hidden bg-linear-to-r from-[#262444] to-[#16152b]">
        {/* <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{ backgroundImage: "linear-gradient(#D4A954 1px,transparent 1px),linear-gradient(90deg,#D4A954 1px,transparent 1px)", backgroundSize: "64px 64px" }} />
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-0 h-[500px] w-[500px] opacity-[0.07]"
          style={{ background: "radial-gradient(circle at 70% 30%, #0B6E4F 0%, transparent 65%)" }} /> */}
        
        <div className="relative z-10 mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-20">
          {/* <SectionEyebrow light label="Register a business" /> */}
          <div className="flex items-center gap-2 mb-5">
            <span className="h-px w-8 bg-white/60" />
            <span className="text-xs font-semibold uppercase tracking-widest text-white/60">Business Registration</span>
          </div>
          <h1 className="font-serif text-[3rem] leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.75rem] max-w-3xl">
            Register your business in Nigeria
            
          </h1>   

          {/* Name search */}
          <div className="mt-10 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm lg:p-8">
            <NameSearch />
          </div>

          
        </div>
      </section>

      {/* ════════════════════════════
          ENTITY TYPE SELECTOR
      ════════════════════════════ */}
      <section className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <SectionEyebrow label="Choose your entity type" />
        <h2 className="mb-2 font-serif text-3xl font-semibold text-[#0A1F1C] sm:text-4xl">
          Which business structure is right for you?
        </h2>
        <p className="mb-10 max-w-xl text-[15px] text-[#0A1F1C]/55">
          Select an entity type below to see a full description, what's included, and the registration process.
        </p>

        {/* Entity grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8 mb-10">
          {ENTITY_TYPES.map((et) => (
            <EntityCard
              key={et.id}
              entity={et}
              isActive={activeEntity === et.id}
              onClick={() => setActiveEntity(et.id)}
            />
          ))}
        </div>

        {/* Entity detail panel */}
        {entity && (
          <div
            className="rounded-3xl border border-[#0A1F1C]/8 bg-white p-7 shadow-sm transition-all duration-200 lg:p-9"
            key={entity.id}
          >
            <EntityDetail entity={entity} />
          </div>
        )}
      </section>

      {/* ════════════════════════════
          HOW TO REGISTER — STEPS
      ════════════════════════════ */}
      <section className="bg-gray-800">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
          <SectionEyebrow light label="How it works" />
          <h2 className="mb-3 font-serif text-3xl font-semibold text-white sm:text-4xl">
            Five steps from search to certificate
          </h2>
          <p className="mb-14 max-w-xl text-[15px] text-white/55">
            Every Formation engagement follows the same transparent process — no surprises, no delays that weren't caused by the CAC.
          </p>

          {/* Desktop: alternating left/right */}
          <div className="relative hidden lg:block">
            {/* Centre spine */}
            <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white/8" />

            <div className="space-y-12">
              {STEPS.map((step, i) => {
                const isLeft = i % 2 === 0;
                return (
                  <div key={step.number} className="grid grid-cols-2 gap-10 items-center">
                    {isLeft ? (
                      <>
                        {/* Content left */}
                        <div className="pr-14 text-right">
                          <span className="font-serif text-sm font-bold" style={{ color: step.color }}>{step.number}</span>
                          <h3 className="mt-1 font-serif text-xl font-semibold text-white">{step.title}</h3>
                          <p className="mt-2 text-[14px] leading-relaxed text-white/55">{step.body}</p>
                          <p className="mt-3 text-[12px] italic text-white/30">💡 {step.tip}</p>
                        </div>
                        {/* Dot + blank right */}
                        <div className="relative pl-14">
                          <div className="absolute left-0 top-1.5 h-4 w-4 -translate-x-1/2 rounded-full border-2 ring-4 ring-[#ffffff]"
                            style={{ borderColor: step.color, background: "#ffffff" }} />
                        </div>
                      </>
                    ) : (
                      <>
                        {/* Blank left + dot */}
                        <div className="relative pr-14">
                          <div className="absolute right-0 top-1.5 h-4 w-4 translate-x-1/2 rounded-full border-2 ring-4 ring-[#ffffff]"
                            style={{ borderColor: step.color, background: "#ffffff" }} />
                        </div>
                        {/* Content right */}
                        <div className="pl-14">
                          <span className="font-serif text-sm font-bold" style={{ color: step.color }}>{step.number}</span>
                          <h3 className="mt-1 font-serif text-xl font-semibold text-white">{step.title}</h3>
                          <p className="mt-2 text-[14px] leading-relaxed text-white/55">{step.body}</p>
                          <p className="mt-3 text-[12px] italic text-white/30">💡 {step.tip}</p>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile: vertical */}
          <div className="space-y-0 lg:hidden">
            {STEPS.map((step, i) => (
              <div key={step.number} className="flex gap-5">
                <div className="flex flex-col items-center">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 ring-4 ring-[#ffffff] font-serif text-sm font-bold"
                    style={{ borderColor: step.color, color: step.color, background: "#ffffff" }}>
                    {step.number}
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className="mt-1 w-px flex-1 bg-white/10" style={{ minHeight: "2.5rem" }} />
                  )}
                </div>
                <div className="pb-8">
                  <h3 className="font-serif text-lg font-semibold text-white">{step.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-white/55">{step.body}</p>
                  <p className="mt-2 text-[12px] italic text-white/30">💡 {step.tip}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Start CTA inline */}
          <div className="mt-14 flex flex-wrap items-center justify-center gap-4">
            <a href="#" className="flex items-center gap-2 rounded-full bg-blue-500 px-8 py-4 text-[15px] font-semibold text-white hover:bg-blue-600 transition-colors">
              Start your registration <ArrowRight size={15} />
            </a>
            <a href="#" className="flex items-center gap-2 rounded-full border border-white/20 px-8 py-4 text-[15px] font-medium text-white hover:bg-white/8 transition-colors">
              <Phone size={15} /> Speak to an advisor — free
            </a>
          </div>
        </div>
      </section>

      {/* ════════════════════════════
          COMPARISON TABLE
      ════════════════════════════ */}
      <section className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <SectionEyebrow label="Compare structures" />
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-3xl font-semibold text-[#0A1F1C] sm:text-4xl">
              Key differences at a glance
            </h2>
            <p className="mt-2 text-[15px] text-[#0A1F1C]/55">
              Comparing the four most commonly registered entity types in Nigeria.
            </p>
          </div>
          <button
            onClick={() => setCompareOpen(v => !v)}
            className="flex shrink-0 items-center gap-2 rounded-full border border-[#0A1F1C]/10 bg-white px-4 py-2 text-[13px] font-semibold text-[#0A1F1C]/70 shadow-sm transition hover:border-[#0B6E4F]/30 hover:text-[#0B6E4F]"
          >
            <ChevronDown size={15} className="transition-transform duration-300"
              style={{ transform: compareOpen ? "rotate(0)" : "rotate(180deg)" }} />
            {compareOpen ? "Show" : "Hide"} comparison
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateRows: compareOpen ? "0fr" : "1fr", transition: "grid-template-rows 0.4s ease" }}>
          <div style={{ overflow: "hidden" }}>
            <div className="mt-2 overflow-x-auto rounded-3xl border border-[#0A1F1C]/8 bg-white shadow-sm">
              {/* Table header */}
              <div className="grid grid-cols-[1.4fr_repeat(4,_1fr)] border-b border-[#0A1F1C]/8">
                <div className="px-5 py-4 text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/30">Feature</div>
                {[
                  { label: "Business Name", color: "#373461" },
                  { label: "Private Ltd",   color: "#373461" },
                  { label: "LLP",           color: "#373461" },
                  { label: "NGO/Trustee",   color: "#373461" },
                ].map((col) => (
                  <div key={col.label} className="border-l border-[#0A1F1C]/6 px-4 py-4 text-center">
                    <p className="text-[13px] font-bold" style={{ color: col.color }}>{col.label}</p>
                  </div>
                ))}
              </div>

              {/* Rows */}
              {COMPARE_ROWS.map((row, ri) => (
                <div
                  key={row.attribute}
                  className="grid grid-cols-[1.4fr_repeat(4,_1fr)] border-b border-[#0A1F1C]/4 last:border-0"
                  style={{ background: ri % 2 === 0 ? "#FFFFFF" : "#FAFAF8" }}
                >
                  <div className="px-5 py-3.5 text-[13px] font-medium text-[#0A1F1C]/70">{row.attribute}</div>
                  {[row.bn, row.ltd, row.llp, row.ngo].map((val, ci) => (
                    <div key={ci} className="flex items-center justify-center border-l border-[#0A1F1C]/5 px-4 py-3.5 text-center">
                      <span className={`text-[13px] ${val.startsWith("✓") ? "font-semibold text-[#0B6E4F]" : val.startsWith("✗") ? "font-semibold text-[#B3401F]" : "text-[#0A1F1C]/65"}`}>
                        {val}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {compareOpen && (
          <p className="mt-3 text-center text-[13px] text-[#0A1F1C]/35">
            Click "Show comparison" to see all 10 features compared across the four main entity types.
          </p>
        )}
      </section>

      

      
    </div>
    <CTAFooter />

    </>
  );
}