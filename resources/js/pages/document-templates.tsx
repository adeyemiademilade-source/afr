import { localizeNairaText } from '@/lib/currency';
import { withDefaults } from "@/lib/section-content";
import { Head, usePage } from "@inertiajs/react";
import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Search, Clock, ArrowRight, BookOpen, Menu, X, Mail,
  TrendingUp, ChevronRight, Tag, Eye, Check,
  Shield, Globe2, Building2, Receipt,
  Share2, Bookmark, ChevronDown,
} from "lucide-react";
import CTAFooter from "@/components/ui/cta-footer";
import ScrollMeter from "@/components/ui/scroll-meter";
import Header3 from "@/components/ui/header-3";
import BookCallModal from "@/components/ui/book-call-modal";

// Guide icons are stored as plain strings since JSON can't hold a
// component reference — this maps that string back to the actual icon.
const GUIDE_ICON_MAP = { Shield, Globe2, Building2, Receipt, BookOpen };

/**
 * Formation — Blog & Business Guides Page
 * Updated: Fixed responsiveness & added smooth scroll-triggered reveal animations.
 */

/* ══════════════════════════════════════════════════════════
   SCROLL ANIMATION WRAPPER COMPONENT
══════════════════════════════════════════════════════════ */
function FadeInSection({ children, className = "", delay = 0 }) {
  const [isVisible, setVisible] = useState(false);
  const domRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          setVisible(true);
          if (domRef.current) observer.unobserve(domRef.current);
        }
      });
    }, { threshold: 0.1 });

    const currentRef = domRef.current;
    if (currentRef) observer.observe(currentRef);

    return () => {
      if (currentRef) observer.unobserve(currentRef);
    };
  }, []);

  return (
    <div
      ref={domRef}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out transform ${
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
      } ${className}`}
    >
      {children}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   CATEGORIES
══════════════════════════════════════════════════════════ */
const CATEGORIES = [
  { id: "all",         label: "All",                color: "#373461" },
  { id: "formation",   label: "Business Formation", color: "#373461" },
  { id: "compliance",  label: "Compliance & Law",   color: "#373461" },
  { id: "tax",         label: "Tax & Finance",      color: "#373461" },
  { id: "branding",    label: "Branding & Digital", color: "#373461" },
  { id: "operations",  label: "Operations & HR",    color: "#373461" },
  { id: "growth",      label: "Growth & Strategy",  color: "#373461" },
];
function getCatColor(id) { return CATEGORIES.find(c => c.id === id)?.color ?? "#373461"; }
function getCatLabel(id) { return CATEGORIES.find(c => c.id === id)?.label ?? id; }

/* ══════════════════════════════════════════════════════════
   ARTICLES — with full body content
══════════════════════════════════════════════════════════ */
const ARTICLES = [
  {
    id: 1,
    category: "formation",
    featured: true,
    title: "Business Name vs Private Limited Company: Which One Does Your Nigerian Business Actually Need?",
    excerpt: "It is the most common question we receive at Formation: should I register a business name or incorporate a limited liability company? The answer depends on your liability appetite, your funding ambitions, and what your clients and partners expect to see — and getting it wrong costs both time and money to fix.",
    author: { name: "Adewale Okafor", role: "CEO, Formation", initials: "AO", color: "#373461" },
    date: "18 June 2025", readTime: "8 min read", views: "4,821",
    photo: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=1200&q=80",
    tags: ["Business Name", "Private Limited Company", "CAC", "CAMA 2020"],
    body: [
      { type: "para", text: "It is the most common question we receive at Formation: should I register a business name or incorporate a limited liability company? The answer is not one-size-fits-all. It depends on your liability appetite, your funding ambitions, the sectors you intend to operate in, and what your clients and partners expect to see when they conduct due diligence on your business." },
      { type: "heading", text: "What is a Business Name?" },
      { type: "para", text: "A business name registration under Part B of the Companies and Allied Matters Act (CAMA) 2020 creates a legally recognised trading identity for a sole trader or an informal partnership of up to 20 persons. It does not create a separate legal entity — the business and its owner remain legally indistinguishable. This means that if your business incurs a debt or is sued, your personal assets (your savings, your car, your home) are at risk." },
      { type: "para", text: "Business name registration is the fastest and least expensive route to legal business identity in Nigeria. Formation can complete the process in 24–48 working hours. You receive a Certificate of Registration, gain the authority to open a corporate bank account, issue invoices under your business name, and operate commercially under CAC-protected branding." },
      { type: "heading", text: "What is a Private Limited Company?" },
      { type: "para", text: "A Private Limited Company (Ltd) incorporated under Part A of CAMA 2020 creates a separate legal entity — a company that is legally distinct from its founders. The company can own property, enter contracts, sue and be sued, and continue to exist regardless of changes in ownership or management. Most importantly, the personal assets of directors and shareholders are protected from company debts up to the amount of their unpaid share capital." },
      { type: "para", text: "Incorporation requires more documentation — a Memorandum and Articles of Association, director and shareholder particulars, share allotment records — and typically takes 5–7 working days through Formation. The cost is higher than a business name registration, but the benefits are substantially greater for any business with growth ambitions." },
      { type: "heading", text: "How to Choose" },
      { type: "list", items: [
        "Choose a Business Name if you are a sole trader, freelancer, or artisan starting out — the cost is low, the process is fast, and the legal formality is proportionate to your current scale.",
        "Choose a Private Limited Company if you intend to raise external investment, apply for a bank loan, tender for government or institutional contracts, hire employees formally, or operate in a regulated sector such as financial services, healthcare, or technology.",
        "Consider future needs: converting a business name to a limited company later is possible but requires a full new incorporation. Starting as a company from day one avoids this transition cost.",
        "Check what your clients expect: many corporate and government procurement processes specifically require suppliers to be incorporated entities with RC numbers.",
      ]},
      { type: "heading", text: "The Bottom Line" },
      { type: "para", text: "For most serious entrepreneurs with growth ambitions, the Private Limited Company is the right structure from the start. The incremental cost of incorporation over business name registration is small relative to the commercial advantages it unlocks. If you are genuinely just testing an idea at minimal cost and scale, a business name is a reasonable starting point — but have a plan to incorporate before you begin engaging institutional clients or seeking external capital." },
      { type: "cta", text: "Ready to register? Formation handles business name registrations from ₦15,000 and Private Limited Company incorporations from ₦65,000 — all CAC fees included." },
    ],
  },
  {
    id: 2,
    category: "compliance",
    featured: false,
    title: "CAMA 2020: The Key Changes Every Nigerian Business Owner Must Understand",
    excerpt: "The Companies and Allied Matters Act 2020 overhauled the legal framework governing Nigerian companies in the most significant way since 1990. Single-member companies are now permitted. The common seal is no longer mandatory. Annual general meetings can be held virtually. Here is what changed — and what it means for your business.",
    author: { name: "Chidinma Nwosu", role: "Head of Corporate Services", initials: "CN", color: "#1A3A5C" },
    date: "5 June 2025", readTime: "12 min read", views: "3,204",
    photo: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=800&q=80",
    tags: ["CAMA 2020", "Compliance", "Company Law", "CAC"],
    body: [
      { type: "para", text: "The Companies and Allied Matters Act 2020 — signed into law by President Muhammadu Buhari on 7 August 2020 — replaced the original CAMA enacted in 1990. The reform was long overdue: Nigeria's corporate legal framework had become outdated relative to regional peers and international best practice. Here are the changes that matter most for Nigerian business owners." },
      { type: "heading", text: "1. Single-Member Companies Are Now Permitted" },
      { type: "para", text: "Under the old CAMA, a minimum of two subscribers was required to incorporate a Private Limited Company. CAMA 2020 removed this requirement, allowing a single individual to form and own a private limited company entirely. This is a significant change for sole entrepreneurs who previously had to bring in a nominal second shareholder simply to satisfy the registration requirement." },
      { type: "heading", text: "2. The Common Seal Is No Longer Mandatory" },
      { type: "para", text: "CAMA 2020 makes the company seal optional for private limited companies. Documents that previously required a seal can now be executed by a director and the company secretary (or two directors) signing in their own names on behalf of the company. However, many Nigerian banks and government agencies continue to request sealed documents — so Formation still recommends procuring a seal as a matter of practical convenience." },
      { type: "heading", text: "3. Virtual AGMs Are Permitted" },
      { type: "para", text: "Shareholders' meetings, including Annual General Meetings, can now be held electronically under CAMA 2020 — by video conference, telephone, or any other electronic platform — provided all participants can hear one another simultaneously. This codifies what many companies were doing informally during the COVID-19 pandemic and makes physical AGMs optional for private companies." },
      { type: "heading", text: "4. Small Companies Are Exempt from Audits" },
      { type: "para", text: "Small companies — defined as those with annual turnover of not more than ₦120 million and a net asset value of not more than ₦60 million — are now exempt from the mandatory statutory audit requirement under certain conditions. This reduces the compliance burden for early-stage businesses, though companies seeking bank financing or investor funding will still typically need audited accounts." },
      { type: "heading", text: "5. NGO Registration Requirements Updated" },
      { type: "para", text: "CAMA 2020 made significant changes to the Incorporated Trustee framework governing NGOs, churches, mosques, and charitable organisations. Trustees are now required to disclose their beneficial ownership details to the CAC, and the Commission has enhanced powers to investigate and deregister organisations found to be operating contrary to their stated objects." },
      { type: "heading", text: "What This Means For You" },
      { type: "para", text: "If your company was incorporated before August 2020, you should review your existing MEMART and statutory registers against CAMA 2020's requirements. Many provisions of the old Act are superseded, and companies that fail to adapt risk non-compliance. Formation offers CAMA 2020 compliance audits that identify gaps and provide a structured remediation plan." },
    ],
  },
];

/* ══════════════════════════════════════════════════════════
   GUIDES — with full body content
══════════════════════════════════════════════════════════ */
const DEFAULT_GUIDES = [
  {
    id: "g1",
    icon: Building2,
    color: "#373461",
    title: "The Complete Guide to Registering a Business in Nigeria",
    description: "A comprehensive, step-by-step walkthrough of every business registration type in Nigeria — from business names to private limited companies, NGOs, and LLPs. Covers documents, costs, timelines, and post-registration obligations.",
    chapters: 9,
    readTime: "35 min read",
    photo: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=700&q=80",
    tags: ["CAC", "Company Registration", "Business Name", "MEMART"],
    body: [
      { type: "para", text: "Registering a business in Nigeria is managed by the Corporate Affairs Commission (CAC) under the Companies and Allied Matters Act (CAMA) 2020. Nigeria offers five main business registration structures, each suited to different business models, risk profiles, and growth ambitions. This guide walks through each in detail." },
      { type: "heading", text: "Chapter 1: Business Name Registration" },
      { type: "para", text: "A business name registration is suitable for sole traders and partnerships of up to 20 persons. It does not create a separate legal entity, and the owner remains personally liable for all business obligations. It is the fastest and most affordable registration type — typically completed in 24–48 hours through Formation." },
      { type: "heading", text: "Chapter 2: Private Limited Company (Ltd)" },
      { type: "para", text: "A Private Limited Company is the most popular business structure for Nigerian SMEs. It creates a separate legal entity, limits the liability of directors and shareholders, and is required for raising investment or tendering for government contracts. Incorporation takes 5–7 working days." },
      { type: "heading", text: "Chapter 3: Public Limited Company (Plc)" },
      { type: "para", text: "A Public Limited Company can offer its shares to the general public and is subject to SEC oversight. It requires a minimum of two directors, a company secretary, and annual audited accounts. PLCs are typically used for large established businesses or those seeking public market listings." },
      { type: "heading", text: "Chapter 4: Limited Liability Partnership (LLP)" },
      { type: "para", text: "The LLP structure — introduced under CAMA 2020 — provides the liability protection of a company with the tax treatment of a partnership. It is particularly suited to professional service firms: law firms, accounting practices, and consulting businesses." },
      { type: "heading", text: "Chapter 5: Incorporated Trustee (NGO)" },
      { type: "para", text: "Incorporated Trustees is the correct legal structure for non-profits, religious organisations, and community associations. Registration involves a mandatory 28-day newspaper publication period and takes approximately 30–45 days in total." },
      { type: "heading", text: "Chapter 6: Documents Required" },
      { type: "list", items: [
        "Valid government-issued ID for all directors and shareholders",
        "Utility bill not older than 3 months for all directors",
        "Company name reservation confirmation",
        "MEMART (for Ltd and Plc) or Constitution (for Incorporated Trustees)",
        "CAC prescribed forms (varies by entity type)",
        "Prescribed CAC registration fees",
      ]},
      { type: "heading", text: "Chapter 7: Post-Registration Obligations" },
      { type: "para", text: "Registration is the beginning, not the end. After incorporation, you must obtain a TIN, register for VAT if your turnover exceeds ₦25 million, file annual returns each year, and maintain up-to-date statutory registers. Formation provides a post-registration compliance brief with every engagement." },
      { type: "cta", text: "Formation handles all entity types. Our packages start from ₦15,000 for a business name to ₦280,000 for the full Launch package including branding and website." },
    ],
  },
  {
    id: "g2",
    icon: Shield,
    color: "#373461",
    title: "Nigerian Business Compliance Calendar: Every Deadline You Need to Know",
    description: "A month-by-month compliance calendar covering CAC annual returns, FIRS tax filing deadlines, PAYE remittance dates, VAT filing windows, pension contribution deadlines, and NHF obligations for Nigerian companies.",
    chapters: 12,
    readTime: "28 min read",
    photo: "https://images.unsplash.com/photo-1568992688065-536aad8a12f6?auto=format&fit=crop&w=700&q=80",
    tags: ["Compliance", "Annual Returns", "Tax", "PAYE"],
    body: [
      { type: "para", text: "Nigerian businesses face a complex web of recurring compliance obligations across multiple regulatory agencies. Missing a deadline is costly — penalties accumulate monthly and some obligations, if ignored long enough, can result in the freezing of bank accounts or cancellation of licences. This guide organises every major obligation into a structured calendar." },
      { type: "heading", text: "Monthly Obligations (Due Every Month)" },
      { type: "list", items: [
        "PAYE remittance: Due to the State IRS by the 10th of each month for the preceding month",
        "VAT returns and remittance: Due to FIRS by the 21st of each month",
        "Pension contributions: Due to PFAs within 7 working days of salary payment",
        "NHF contributions: Due to FMBN by the end of each month",
        "NSITF contributions: Due by the end of each month",
      ]},
      { type: "heading", text: "Annual Obligations" },
      { type: "list", items: [
        "CAC Annual Returns: Due within 42 days of AGM (typically mid-year for calendar-year companies)",
        "Company Income Tax (CIT) return: Due within 6 months of financial year end",
        "Employment Tax (Employer's Annual Return): Due 31 January for the preceding year",
        "WHT Annual Return: Filed with annual CIT return",
        "Audited financial statements: Must be attached to CIT return",
      ]},
      { type: "heading", text: "Event-Driven Obligations" },
      { type: "list", items: [
        "Change of directors: CAC filing within 15 days of appointment or resignation",
        "Change of registered address: CAC filing within 14 days of change",
        "Share transfer or allotment: CAC filing within 15 days",
        "VAT registration: Required once ₦25m turnover threshold is crossed",
        "Data breach: NDPC notification within 72 hours of discovery",
      ]},
      { type: "heading", text: "Sector-Specific Obligations" },
      { type: "para", text: "Businesses in regulated sectors have additional obligations beyond those listed above. Financial institutions file returns with the CBN. Insurance companies file with NAICOM. Capital market operators file with SEC. Healthcare businesses comply with NAFDAC and state health authorities. Food manufacturers comply with NAFDAC's product registration requirements. Formation's compliance team identifies and manages sector-specific obligations for each client." },
      { type: "cta", text: "Formation's compliance calendar service tracks every obligation for your business and ensures filings are never missed. Contact us to set up your compliance schedule." },
    ],
  },
  {
    id: "g3",
    icon: Receipt,
    color: "#373461",
    title: "Nigerian Tax Guide for Small Businesses and Startups",
    description: "Everything Nigerian SMEs need to understand about their tax obligations — from TIN registration and VAT to Company Income Tax, Withholding Tax, and Finance Act provisions that apply to businesses below ₦100 million in turnover.",
    chapters: 8,
    readTime: "40 min read",
    photo: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=700&q=80",
    tags: ["Tax", "FIRS", "VAT", "Company Income Tax"],
    body: [
      { type: "para", text: "Nigerian businesses face several distinct tax obligations, administered by the Federal Inland Revenue Service (FIRS) at the federal level and State Internal Revenue Services (SIRS) at the state level. Understanding the full picture early — before liabilities accumulate — is one of the most valuable investments an entrepreneur can make." },
      { type: "heading", text: "Tax Identification Number (TIN)" },
      { type: "para", text: "Every business and individual in Nigeria must register with the FIRS to obtain a Tax Identification Number. The TIN is your primary identifier across all federal tax systems and is required for: opening a corporate bank account, filing any federal tax return, applying for a Tax Clearance Certificate, and tendering for government contracts." },
      { type: "heading", text: "Value Added Tax (VAT)" },
      { type: "para", text: "VAT at 7.5% applies to most goods and services supplied in Nigeria, with specific exemptions for basic food items, medical products, and educational materials. Businesses with annual turnover exceeding ₦25 million must register for VAT, file monthly returns, and remit net VAT (output minus input) to the FIRS by the 21st of each month." },
      { type: "heading", text: "Company Income Tax (CIT)" },
      { type: "para", text: "Company Income Tax is levied on the profits of Nigerian companies. The standard rate is 30%. However, under the Finance Act 2020, companies with annual turnover below ₦25 million (small companies) pay CIT at 0%, companies between ₦25 million and ₦100 million (medium companies) pay at 20%, and large companies pay at 30%." },
      { type: "heading", text: "Withholding Tax (WHT)" },
      { type: "para", text: "Withholding Tax is a deduction mechanism — not a separate tax. When you pay for certain services (consulting, rent, professional fees, construction), you deduct WHT at the applicable rate (5% or 10% depending on the payment type) and remit it to the FIRS on the payee's behalf. The payee claims the WHT as a credit against their own CIT liability." },
      { type: "heading", text: "Education Tax (ET)" },
      { type: "para", text: "Every Nigerian company is liable for Education Tax at 2.5% of assessable profits. This is in addition to Company Income Tax and is remitted to the Tertiary Education Trust Fund (TETFund)." },
      { type: "cta", text: "Formation's tax advisory team registers your business for all applicable taxes, files returns, and ensures your business remains fully compliant with FIRS." },
    ],
  },
  {
    id: "g4",
    icon: Globe2,
    color: "#373461",
    title: "Building Your Brand in Nigeria: From Logo to Website to Brochure",
    description: "A practical guide to building a professional brand identity for a Nigerian business — covering logo design briefs, domain registration, Google Workspace setup, website content strategy, and business brochure structure.",
    chapters: 7,
    readTime: "25 min read",
    photo: "https://images.unsplash.com/photo-1626785774573-4b799315345d?auto=format&fit=crop&w=700&q=80",
    tags: ["Branding", "Logo", "Website", "Digital Identity"],
    body: [
      { type: "para", text: "Building a professional brand identity is not a luxury reserved for large companies. In the Nigerian market — where trust is hard-won and personal referrals remain the dominant sales channel — a credible, consistent visual identity gives your business a significant advantage over competitors who present themselves less professionally." },
      { type: "heading", text: "Step 1: Define Your Brand Before You Design It" },
      { type: "para", text: "Brand identity design starts with strategic clarity, not with a designer's software. Before commissioning a logo, be clear about: your target audience and what they value, your principal competitors and how you differentiate from them, the three words that best describe your business, and the emotional tone you want to project (formal/authoritative vs. accessible/friendly)." },
      { type: "heading", text: "Step 2: Logo Design" },
      { type: "para", text: "Your logo is the cornerstone of your visual identity. Commission a bespoke design — not a template. A professional logo for a Nigerian business should cost between ₦80,000 and ₦250,000, depending on the studio and the complexity of the brief. Expect to see 2–3 initial concepts and go through at least one round of revisions before arriving at the final mark." },
      { type: "heading", text: "Step 3: Domain Name and Email" },
      { type: "para", text: "Register your company domain name (.com.ng or .ng for Nigerian businesses, .com as a complement for international reach). Set up professional email through Google Workspace or Microsoft 365 — yourname@yourcompany.ng is the standard. Avoid using Gmail, Yahoo, or Hotmail for business correspondence." },
      { type: "heading", text: "Step 4: Website" },
      { type: "para", text: "Your website needs to answer four questions for every visitor within 5 seconds: who you are, what you do, who you serve, and how to contact you. Keep the structure simple: Home, About, Services (or Products), and Contact — plus any additional pages specific to your business. A Nigerian business website should load in under 3 seconds on a mobile connection." },
      { type: "heading", text: "Step 5: Business Stationery and Collateral" },
      { type: "para", text: "Your letterhead, business cards, email signature, and company profile brochure should all carry your logo and follow the same colour and typography system. Consistency is what makes a brand feel established and trustworthy. Commission these alongside your website so that everything is designed together by the same team." },
      { type: "cta", text: "Formation's brand bundle — logo, website, and brochure — starts at ₦225,000 and saves 30% versus commissioning each service individually." },
    ],
  },
];

/* ══════════════════════════════════════════════════════════
   ARTICLE MODAL (Responsive & Touch Friendly)
══════════════════════════════════════════════════════════ */
function ArticleModal({ item, isGuide, onClose }) {
  const scrollRef = useRef(null);
  const color = isGuide ? item.color : getCatColor(item.category);
  const [bookCallOpen, setBookCallOpen] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { 
      document.removeEventListener("keydown", onKey); 
      document.body.style.overflow = ""; 
    };
  }, [onClose]);

  const Icon = isGuide ? item.icon : null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-4 md:p-6"
      style={{ background: "rgba(10,31,28,0.75)", backdropFilter: "blur(6px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={scrollRef}
        className="relative flex h-[92vh] sm:h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl bg-white sm:rounded-2xl shadow-2xl animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Fixed close button */}
        <button
          onClick={onClose}
          aria-label="Close article"
          className="absolute right-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-md backdrop-blur-sm text-[#0A1F1C]/70 hover:text-[#0A1F1C] hover:bg-white transition-all"
        >
          <X size={18} />
        </button>

        {/* Hero image header */}
        <div className="relative h-40 shrink-0 overflow-hidden sm:h-56 md:h-64">
          <img
            src={item.photo}
            alt={item.title}
            className="h-full w-full object-cover"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: `linear-gradient(to top, ${color}EE 0%, rgba(0,0,0,0.3) 60%, transparent 100%)` }}
          />

          {/* Category / type badge */}
          <div className="absolute bottom-3 left-4 sm:bottom-4 sm:left-6 flex items-center gap-2">
            {isGuide ? (
              <>
                <span className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
                  {Icon && <Icon size={16} className="text-white" />}
                </span>
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-white backdrop-blur-sm">
                  Complete Guide · {item.chapters} chapters
                </span>
              </>
            ) : (
              <span
                className="rounded-full px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-white"
                style={{ background: color }}
              >
                {getCatLabel(item.category)}
              </span>
            )}
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto">
          {/* Header */}
          <div className="border-b border-[#0A1F1C]/8 px-4 py-5 sm:px-8 sm:py-6">
            <h2 className="font-serif text-xl leading-snug text-[#0A1F1C] sm:text-2xl md:text-3xl font-bold sm:font-semibold">
              {item.title}
            </h2>

            {/* Meta details */}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              {!isGuide && item.author && (
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: item.author.color }}>
                    {item.author.initials}
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-[#0A1F1C]">{item.author.name}</p>
                    <p className="text-[10px] text-[#0A1F1C]/45">{item.author.role}</p>
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-3 text-[11px] text-[#0A1F1C]/60">
                {item.date && (
                  <span className="flex items-center gap-1">📅 {item.date}</span>
                )}
                <span className="flex items-center gap-1">
                  <Clock size={11} /> {item.readTime}
                </span>
                {item.views && (
                  <span className="flex items-center gap-1">
                    <Eye size={11} /> {item.views} views
                  </span>
                )}
              </div>
            </div>

            {/* Tags */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {item.tags.map(tag => (
                <span key={tag} className="rounded-full border border-[#0A1F1C]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#0A1F1C]/60">
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Article content body */}
          <div className="px-4 py-6 sm:px-8 sm:py-8">
            {(item.body || []).map((block, i) => {
              if (block.type === "para") {
                return <p key={i} className="mb-4 text-[14px] sm:text-[15px] leading-[1.8] text-[#0A1F1C]/80">{localizeNairaText(block.text)}</p>;
              }
              if (block.type === "heading") {
                return (
                  <h3 key={i} className="mb-3 mt-6 sm:mt-8 font-serif text-lg sm:text-xl font-semibold text-[#0A1F1C]" style={{ color }}>
                    {localizeNairaText(block.text)}
                  </h3>
                );
              }
              if (block.type === "list") {
                return (
                  <ul key={i} className="mb-5 space-y-2.5">
                    {block.items.map((itemStr, j) => (
                      <li key={j} className="flex items-start gap-2.5 text-[13px] sm:text-[14px] leading-relaxed text-[#0A1F1C]/80">
                        <Check size={14} strokeWidth={2.5} className="mt-1 shrink-0" style={{ color }} />
                        <span>{itemStr}</span>
                      </li>
                    ))}
                  </ul>
                );
              }
              if (block.type === "cta") {
                return (
                  <div key={i} className="mt-6 sm:mt-8 rounded-2xl p-5 sm:p-6 text-white" style={{ background: color }}>
                    <p className="text-[13px] sm:text-[14px] leading-relaxed opacity-95 mb-4">{localizeNairaText(block.text)}</p>
                    <a
                      href="#"
                      className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[13px] font-semibold transition-opacity hover:opacity-90"
                      style={{ color }}
                    >
                      Get started <ArrowRight size={13} />
                    </a>
                  </div>
                );
              }
              return null;
            })}

            {/* Share / actions footer */}
            <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#0A1F1C]/8 pt-6">
              <div className="flex gap-2 w-full sm:w-auto">
                <button className="flex-1 sm:flex-none justify-center items-center gap-1.5 rounded-full border border-[#0A1F1C]/10 px-4 py-2 text-[12px] font-medium text-[#0A1F1C]/70 hover:border-[#373461]/30 hover:text-[#373461] transition-colors flex">
                  <Bookmark size={13} /> Save
                </button>
                <button className="flex-1 sm:flex-none justify-center items-center gap-1.5 rounded-full border border-[#0A1F1C]/10 px-4 py-2 text-[12px] font-medium text-[#0A1F1C]/70 hover:border-[#373461]/30 hover:text-[#373461] transition-colors flex">
                  <Share2 size={13} /> Share
                </button>
              </div>
              <button
                type="button"
                onClick={() => setBookCallOpen(true)}
                className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
                style={{ background: color }}
              >
                Speak to an advisor <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>
      {bookCallOpen && <BookCallModal accent={color} onClose={() => setBookCallOpen(false)} />}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   GUIDE CARD (Fully Mobile Responsive Layout)
══════════════════════════════════════════════════════════ */
function GuideCard({ guide, onOpen }) {
  const Icon = guide.icon;
  return (
    <div 
      onClick={onOpen}
      className="group flex flex-col sm:flex-row overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-xs transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-[#0A1F1C]/10 cursor-pointer"
    >
      <div className="relative h-44 sm:h-auto sm:w-44 md:w-48 shrink-0 overflow-hidden">
        <img 
          src={guide.photo} 
          alt={guide.title} 
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" 
        />
        <div className="absolute inset-0 bg-gradient-to-t sm:bg-gradient-to-r from-transparent via-transparent to-[#373461]/30" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: guide.color + "15" }}>
            <Icon size={14} style={{ color: guide.color }} />
          </span>
          <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Complete Guide</span>
        </div>
        <h3 className="font-serif text-base sm:text-lg font-semibold leading-snug text-[#0A1F1C] group-hover:text-[#373461] transition-colors line-clamp-2">
          {guide.title}
        </h3>
        <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-[#0A1F1C]/65 line-clamp-2">
          {guide.description}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-gray-100 pt-3">
          <span className="flex items-center gap-1 text-[11px] text-[#0A1F1C]/50">
            <BookOpen size={11} /> {guide.chapters} chapters
          </span>
          <span className="flex items-center gap-1 text-[11px] text-[#0A1F1C]/50">
            <Clock size={11} /> {guide.readTime}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold group-hover:gap-2 transition-all" style={{ color: guide.color }}>
          Read guide <ChevronRight size={13} />
        </div>
      </div>
    </div>
  );
}

/* Document-template article card — same "open in ArticleModal" flow as
   GuideCard above, just reading the blog-article-shaped fields
   (category/excerpt/readTime) instead of the guide-shaped ones. */
function TemplateArticleCard({ item, onOpen }) {
  const color = getCatColor(item.category);
  return (
    <div
      onClick={onOpen}
      className="group flex flex-col sm:flex-row overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-xs transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-[#0A1F1C]/10 cursor-pointer"
    >
      <div className="relative h-44 sm:h-auto sm:w-44 md:w-48 shrink-0 overflow-hidden">
        <img
          src={item.photo}
          alt={item.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t sm:bg-gradient-to-r from-transparent via-transparent to-[#373461]/30" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center gap-2">
          <span
            className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-white"
            style={{ background: color }}
          >
            {getCatLabel(item.category)}
          </span>
        </div>
        <h3 className="font-serif text-base sm:text-lg font-semibold leading-snug text-[#0A1F1C] group-hover:text-[#373461] transition-colors line-clamp-2">
          {item.title}
        </h3>
        <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-[#0A1F1C]/65 line-clamp-2">
          {item.excerpt}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-gray-100 pt-3">
          <span className="flex items-center gap-1 text-[11px] text-[#0A1F1C]/50">
            <Clock size={11} /> {item.readTime}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold group-hover:gap-2 transition-all" style={{ color }}>
          Read article <ChevronRight size={13} />
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════ */
export default function BlogPage() {
  const { sections } = usePage().props as any;

  const GUIDES = sections?.guides?.length
    ? sections.guides.map((g) => ({ ...g, icon: GUIDE_ICON_MAP[g.icon] || BookOpen }))
    : DEFAULT_GUIDES;

  const DEFAULT_GUIDES_HEADING = {
    eyebrow: 'Complete guides',
    title: 'Deep-dive reference guides',
    subtitle: 'Click any guide to read the full content — no signup required.',
  };
  const GUIDES_HEADING = sections?.guides_heading?.title ? sections.guides_heading : DEFAULT_GUIDES_HEADING;

  const ARTICLES = sections?.articles?.length ? sections.articles : [];

  const DEFAULT_ARTICLES_HEADING = {
    eyebrow: 'Templates & articles',
    title: 'Document guides and templates',
    subtitle: 'In-depth articles on the documents, filings, and paperwork every Nigerian business needs.',
  };
  const ARTICLES_HEADING = sections?.articles_heading?.title ? sections.articles_heading : DEFAULT_ARTICLES_HEADING;

  const DEFAULT_NEWSLETTER = {
    eyebrow: 'Free weekly newsletter',
    title: 'CAC updates, compliance guides, and business resources — weekly.',
    subtext: 'Join 8,400+ Nigerian entrepreneurs. No spam. Unsubscribe at any time.',
  };
  const NEWSLETTER = sections?.newsletter?.title ? sections.newsletter : DEFAULT_NEWSLETTER;
  const LABELS = withDefaults(
    {
      subscribedMessage: "You're subscribed! Check your inbox to confirm.",
      emailPlaceholder: "yourname@company.com",
    },
    sections?.labels,
  );

  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [openItem, setOpenItem] = useState(null);   // { item, isGuide }

  function handleSubscribe(e) { 
    e.preventDefault(); 
    if (email.trim()) setSubscribed(true); 
  }
  
  function openGuide(guide) { 
    setOpenItem({ item: guide, isGuide: true }); 
  }

  function openArticle(article) {
    setOpenItem({ item: article, isGuide: false });
  }

  return (
    <>
      <Head title="Blog & Business Guides - DAS Formation">
        <link rel="preconnect" href="https://fonts.bunny.net" />
        <link
          href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
          rel="stylesheet"
        />
      </Head>
      <div className="font-sans antialiased bg-white min-h-screen overflow-x-hidden selection:bg-[#373461] selection:text-white">
        <ScrollMeter containerRef={null} />
        <Header3 />

        {/* ════ GUIDES SECTION ════ */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
          <FadeInSection>
            <div className="flex items-center gap-2 mb-3">
              <span className="h-px w-8 bg-gray-400" />
              <span className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                {GUIDES_HEADING.eyebrow}
              </span>
            </div>
          </FadeInSection>

          <FadeInSection delay={100}>
            <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl text-[#0A1F1C] font-bold sm:font-semibold">
                  {GUIDES_HEADING.title}
                </h2>
                <p className="mt-2 text-sm sm:text-[15px] text-[#0A1F1C]/60 max-w-lg">
                  {GUIDES_HEADING.subtitle}
                </p>
              </div>
            </div>
          </FadeInSection>

          {/* Guide Cards Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {GUIDES.map((guide, idx) => (
              <FadeInSection key={guide.id} delay={150 * (idx + 1)}>
                <GuideCard guide={guide} onOpen={() => openGuide(guide)} />
              </FadeInSection>
            ))}
          </div>
        </section>

        {/* ════ ARTICLES SECTION ════ */}
        {ARTICLES.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
            <FadeInSection>
              <div className="flex items-center gap-2 mb-3">
                <span className="h-px w-8 bg-gray-400" />
                <span className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                  {ARTICLES_HEADING.eyebrow}
                </span>
              </div>
            </FadeInSection>

            <FadeInSection delay={100}>
              <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl text-[#0A1F1C] font-bold sm:font-semibold">
                    {ARTICLES_HEADING.title}
                  </h2>
                  <p className="mt-2 text-sm sm:text-[15px] text-[#0A1F1C]/60 max-w-lg">
                    {ARTICLES_HEADING.subtitle}
                  </p>
                </div>
              </div>
            </FadeInSection>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {ARTICLES.map((item, idx) => (
                <FadeInSection key={item.id} delay={150 * (idx + 1)}>
                  <TemplateArticleCard item={item} onOpen={() => openArticle(item)} />
                </FadeInSection>
              ))}
            </div>
          </section>
        )}

        {/* ════ NEWSLETTER SECTION ════ */}
        <section className="bg-gradient-to-r from-gray-900 via-slate-800 to-gray-900 py-12 sm:py-16">
          <FadeInSection>
            <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10">
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-blue-400 mb-2">
                    {NEWSLETTER.eyebrow}
                  </p>
                  <h2 className="font-serif text-xl sm:text-2xl lg:text-3xl text-white leading-snug font-bold sm:font-semibold">
                    {NEWSLETTER.title}
                  </h2>
                  <p className="mt-3 text-xs sm:text-sm text-white/70">
                    {NEWSLETTER.subtext}
                  </p>
                </div>
                <div>
                  {subscribed ? (
                    <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-5 py-4">
                      <Mail size={18} className="text-blue-400 shrink-0" />
                      <p className="text-sm font-semibold text-white">
                        {LABELS.subscribedMessage}
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleSubscribe} className="space-y-3">
                      <input 
                        type="email" 
                        required 
                        value={email} 
                        onChange={e => setEmail(e.target.value)}
                        placeholder={LABELS.emailPlaceholder}
                        className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3.5 text-sm text-white placeholder:text-white/40 outline-none focus:border-white/50 focus:ring-1 focus:ring-white/50 transition" 
                      />
                      <button 
                        type="submit" 
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-sm font-semibold text-white hover:bg-blue-500 active:scale-[0.99] transition-all"
                      >
                        Subscribe — it's free <ArrowRight size={14} />
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </FadeInSection>
        </section>

        {/* ════ ARTICLE / GUIDE MODAL ════ */}
        {openItem && (
          <ArticleModal 
            item={openItem.item} 
            isGuide={openItem.isGuide} 
            onClose={() => setOpenItem(null)} 
          />
        )}
      </div>

      <CTAFooter />
    </>
  );
}