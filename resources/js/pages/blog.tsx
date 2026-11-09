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
import BookCallModal from "@/components/ui/book-call-modal";

// Guide icons are stored as plain strings since JSON can't hold a
// component reference — this maps that string back to the actual icon.
const GUIDE_ICON_MAP = { Shield, Globe2, Building2, Receipt, BookOpen };
import Header3 from "@/components/ui/header-3";

/* ══════════════════════════════════════════════════════════
   SCROLL ANIMATION HELPER
══════════════════════════════════════════════════════════ */
function FadeInOnScroll({ children, className = "", delay = 0 }) {
  const [isVisible, setIsVisible] = useState(false);
  const domRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            if (domRef.current) observer.unobserve(domRef.current);
          }
        });
      },
      { threshold: 0.1 }
    );

    const { current } = domRef;
    if (current) observer.observe(current);

    return () => {
      if (current) observer.unobserve(current);
    };
  }, []);

  return (
    <div
      ref={domRef}
      className={`transition-all duration-700 ease-out ${
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
      } ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   CATEGORIES
══════════════════════════════════════════════════════════ */
const DEFAULT_CATEGORIES = [
  { id: "all",         label: "All",                color: "#373461" },
  { id: "formation",   label: "Business Formation", color: "#373461" },
  { id: "compliance",  label: "Compliance & Law",   color: "#373461" },
  { id: "tax",         label: "Tax & Finance",      color: "#373461" },
  { id: "branding",    label: "Branding & Digital", color: "#373461" },
  { id: "operations",  label: "Operations & HR",    color: "#373461" },
  { id: "growth",      label: "Growth & Strategy",  color: "#373461" },
];
function getCatColor(id, categories = DEFAULT_CATEGORIES) { return categories.find(c => c.id === id)?.color ?? "#373461"; }
function getCatLabel(id, categories = DEFAULT_CATEGORIES) { return categories.find(c => c.id === id)?.label ?? id; }

/* ══════════════════════════════════════════════════════════
   ARTICLES
══════════════════════════════════════════════════════════ */
const DEFAULT_ARTICLES = [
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
    author: { name: "Chidinma Nwosu", role: "Head of Corporate Services", initials: "CN", color: "#373461" },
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
  {
    id: 3,
    category: "tax",
    featured: false,
    title: "How to Get a Tax Clearance Certificate in Nigeria: A Step-by-Step Guide",
    excerpt: "A Tax Clearance Certificate is required for opening a corporate bank account, tendering for government contracts, renewing professional licences, and applying for immigration permits. Yet thousands of Nigerian businesses operate without one — often because the process seems more complicated than it actually is.",
    author: { name: "Olumide Adeyemi", role: "Tax Advisory Specialist", initials: "OA", color: "#373461" },
    date: "29 May 2025", readTime: "10 min read", views: "5,118",
    photo: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=800&q=80",
    tags: ["Tax Clearance Certificate", "FIRS", "TIN", "VAT"],
    body: [
      { type: "para", text: "A Tax Clearance Certificate (TCC) is an official document issued by the Federal Inland Revenue Service confirming that a business or individual has met all their federal tax obligations for the preceding three years. It is not a luxury — it is a prerequisite for most significant commercial activities in Nigeria." },
      { type: "heading", text: "When You Need a TCC" },
      { type: "list", items: [
        "Opening or maintaining a corporate bank account",
        "Tendering for federal, state, or local government contracts",
        "Renewing professional licences (PENCOM, SEC, CBN, etc.)",
        "Processing immigration-related applications including expatriate quotas",
        "Applying for government waivers, incentives, or grants",
        "Certain import and export transactions",
      ]},
      { type: "heading", text: "Step 1: Obtain a Tax Identification Number" },
      { type: "para", text: "Every entity applying for a TCC must first have a registered TIN. For newly incorporated companies, the TIN is typically obtained as part of the CAC registration process. For businesses that have been operating informally, TIN registration must be completed at the nearest FIRS office or through the FIRS e-Tax portal. Formation can handle TIN registration on your behalf as a standalone service." },
      { type: "heading", text: "Step 2: Ensure Three Years of Tax Returns Are Filed" },
      { type: "para", text: "The TCC covers the three most recent tax years. For a company seeking a TCC in 2025, the FIRS will review tax returns and assessments for 2022, 2023, and 2024. If returns have not been filed for any of these years, they must be submitted before the TCC application can proceed. Formation's tax advisory team handles outstanding return preparation and submission as part of our TCC regularisation service." },
      { type: "heading", text: "Step 3: Settle Any Outstanding Tax Liabilities" },
      { type: "para", text: "The FIRS will not issue a TCC while any assessed tax liability remains outstanding. This includes principal tax, late filing penalties, and interest on overdue amounts. If your company has unpaid liabilities, Formation can advise on regularisation options — including negotiating instalment payment arrangements under the FIRS Voluntary Assets and Income Declaration Scheme (VAIDS) where applicable." },
      { type: "heading", text: "Step 4: Submit the TCC Application" },
      { type: "para", text: "The formal application is submitted to your FIRS Tax Office (the office where your company file is maintained) using the prescribed form. The application must be accompanied by your most recent audited accounts, your latest tax returns, evidence of payment of all assessed taxes, and your company's CAC certificate. Processing typically takes 2–4 weeks, though this can vary by office." },
      { type: "heading", text: "Common Reasons Applications Are Rejected" },
      { type: "list", items: [
        "Outstanding assessments not yet settled",
        "Missing or incomplete tax return filings",
        "Mismatch between company records at FIRS and CAC",
        "TIN not properly linked to current company directors",
        "Incorrect or incomplete application documentation",
      ]},
      { type: "cta", text: "Formation manages the complete TCC process — from FIRS TIN verification through to certificate collection — as a standalone service. Contact us to get started." },
    ],
  },
  {
    id: 4,
    category: "formation",
    featured: false,
    title: "How to Register an NGO or Incorporated Trustee in Nigeria: Everything You Need to Know",
    excerpt: "Faith-based organisations, community associations, professional bodies, and charitable foundations all require registration as Incorporated Trustees under Part F of CAMA 2020. The process is more involved than a standard company registration — including a mandatory 28-day newspaper publication period — but it is entirely manageable with the right preparation.",
    author: { name: "Chidinma Nwosu", role: "Head of Corporate Services", initials: "CN", color: "#373461" },
    date: "14 May 2025", readTime: "9 min read", views: "2,876",
    photo: "https://images.unsplash.com/photo-1559027615-cd4628902d4a?auto=format&fit=crop&w=800&q=80",
    tags: ["NGO", "Incorporated Trustee", "CAMA 2020", "Non-profit"],
    body: [
      { type: "para", text: "Incorporated Trustee registration is the appropriate legal structure for non-profit organisations, religious bodies, charitable foundations, community development associations, and professional associations in Nigeria. Unlike a company, an Incorporated Trustee does not have shareholders — it has trustees who hold its assets and manage its affairs in accordance with its Constitution." },
      { type: "heading", text: "Who Needs IT Registration?" },
      { type: "list", items: [
        "Non-governmental organisations (NGOs) and charitable foundations",
        "Churches, mosques, and religious organisations of all denominations",
        "Community development associations (CDAs)",
        "Professional bodies and trade associations",
        "Alumni associations and social clubs",
        "Educational and welfare trusts",
      ]},
      { type: "heading", text: "The IT Registration Process" },
      { type: "para", text: "The IT registration process under Part F of CAMA 2020 has a distinctive feature not found in company registration: a mandatory 28-day newspaper publication period. Before the CAC will process your application, you must publish a notice of your intention to register in at least two national newspapers. Any member of the public or existing organisation can object to the registration within this 28-day window." },
      { type: "heading", text: "Key Documents Required" },
      { type: "list", items: [
        "Constitution of the organisation (the governing document)",
        "Minutes of the meeting at which the decision to register was made",
        "List of trustees with their personal details and consent letters",
        "Evidence of newspaper publication in two national papers",
        "CAC Form IT 1 (Application for Registration of Trustees)",
        "Valid government-issued ID for each trustee",
        "Utility bill for the organisation's principal office",
      ]},
      { type: "heading", text: "Faith-Based Organisations: Special Considerations" },
      { type: "para", text: "Churches and mosques face additional regulatory considerations beyond the CAC. Depending on your denomination and the states in which you operate, you may need to engage with the relevant state government ministry, the National Council of Churches of Nigeria (NCCN), or the Nigerian Supreme Council for Islamic Affairs (NSCIA). Formation advises on these interactions as part of our Incorporated Trustee engagement." },
      { type: "heading", text: "Timeline and Cost" },
      { type: "para", text: "The minimum timeline for IT registration is approximately 30–35 days from initiation, driven by the mandatory newspaper publication period. The CAC's processing of the application itself typically takes 10–14 additional working days after the objection period closes. Formation's Incorporated Trustee package starts from ₦90,000 including CAC fees and newspaper publication costs." },
    ],
  },
];

/* ══════════════════════════════════════════════════════════
   GUIDES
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
    ],
  },
];

/* ══════════════════════════════════════════════════════════
   ARTICLE MODAL
══════════════════════════════════════════════════════════ */
function ArticleModal({ item, isGuide, onClose, categories = DEFAULT_CATEGORIES }) {
  const scrollRef = useRef(null);
  const color = isGuide ? item.color : getCatColor(item.category, categories);
  const [bookCallOpen, setBookCallOpen] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [onClose]);

  const Icon = isGuide ? item.icon : null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-4 md:p-6"
      style={{ background: "rgba(10,31,28,0.70)", backdropFilter: "blur(6px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={scrollRef}
        className="relative flex h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl bg-white sm:h-[88vh] sm:rounded-2xl"
        style={{ boxShadow: "0 32px 80px rgba(10,31,28,0.30)" }}
      >
        {/* Fixed close button */}
        <button
          onClick={onClose}
          aria-label="Close article"
          className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-md backdrop-blur-sm text-[#0A1F1C]/50 hover:text-[#0A1F1C] hover:bg-white transition-all sm:right-4 sm:top-4"
        >
          <X size={18} />
        </button>

        {/* Hero image */}
        <div className="relative h-44 shrink-0 overflow-hidden sm:h-56 md:h-64">
          <img
            src={item.photo}
            alt={item.title}
            className="h-full w-full object-cover"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: `linear-gradient(to top, ${color}CC 0%, rgba(0,0,0,0.3) 60%, transparent 100%)` }}
          />

          {/* Category / type badge */}
          <div className="absolute bottom-4 left-4 sm:left-6 flex items-center gap-2">
            {isGuide ? (
              <>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
                  {Icon && <Icon size={16} className="text-white" />}
                </span>
                <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white backdrop-blur-sm">
                  Complete Guide · {item.chapters} chapters
                </span>
              </>
            ) : (
              <span
                className="rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white"
                style={{ background: color }}
              >
                {getCatLabel(item.category, categories)}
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

            {/* Meta */}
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
              <div className="flex flex-wrap gap-3">
                {item.date && (
                  <span className="flex items-center gap-1 text-[11px] text-[#0A1F1C]/45">
                    <span className="font-serif">📅</span> {item.date}
                  </span>
                )}
                <span className="flex items-center gap-1 text-[11px] text-[#0A1F1C]/45">
                  <Clock size={11} /> {item.readTime}
                </span>
                {item.views && (
                  <span className="flex items-center gap-1 text-[11px] text-[#0A1F1C]/45">
                    <Eye size={11} /> {item.views} views
                  </span>
                )}
              </div>
            </div>

            {/* Tags */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {item.tags.map(tag => (
                <span key={tag} className="rounded-full border border-[#0A1F1C]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#0A1F1C]/50">
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Article body */}
          <div className="px-4 py-6 sm:px-8 sm:py-7">
            {(item.body || []).map((block, i) => {
              if (block.type === "para") {
                return <p key={i} className="mb-4 text-[14px] sm:text-[15px] leading-[1.8] text-[#0A1F1C]/70">{localizeNairaText(block.text)}</p>;
              }
              if (block.type === "heading") {
                return (
                  <h3 key={i} className="mb-3 mt-7 font-serif text-lg sm:text-xl font-semibold text-[#0A1F1C]" style={{ color }}>
                    {localizeNairaText(block.text)}
                  </h3>
                );
              }
              if (block.type === "list") {
                return (
                  <ul key={i} className="mb-5 space-y-2.5">
                    {block.items.map((item, j) => (
                      <li key={j} className="flex items-start gap-2.5 text-[13px] sm:text-[14px] leading-relaxed text-[#0A1F1C]/70">
                        <Check size={14} strokeWidth={2.5} className="mt-0.5 shrink-0" style={{ color }} />
                        {item}
                      </li>
                    ))}
                  </ul>
                );
              }
              if (block.type === "cta") {
                return (
                  <div key={i} className="mt-8 rounded-2xl p-5 sm:p-6 text-white" style={{ background: color }}>
                    <p className="text-[13px] sm:text-[14px] leading-relaxed opacity-90 mb-4">{localizeNairaText(block.text)}</p>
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

            {/* Share / actions */}
            <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-t border-[#0A1F1C]/8 pt-6">
              <div className="flex gap-2">
                <button className="flex items-center gap-1.5 rounded-full border border-[#0A1F1C]/10 px-4 py-2 text-[12px] font-medium text-[#0A1F1C]/55 hover:border-[#373461]/30 hover:text-[#373461] transition-colors">
                  <Bookmark size={13} /> Save
                </button>
                <button className="flex items-center gap-1.5 rounded-full border border-[#0A1F1C]/10 px-4 py-2 text-[12px] font-medium text-[#0A1F1C]/55 hover:border-[#373461]/30 hover:text-[#373461] transition-colors">
                  <Share2 size={13} /> Share
                </button>
              </div>
              <button
                type="button"
                onClick={() => setBookCallOpen(true)}
                className="flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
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
   AUTHOR CHIP
══════════════════════════════════════════════════════════ */
function AuthorChip({ author, date, readTime, light }) {
  const tc = light ? "rgba(255,255,255,0.55)" : "rgba(10,31,28,0.50)";
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: author.color }}>
        {author.initials}
      </div>
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <span className="text-[12px] font-semibold" style={{ color: light ? "rgba(255,255,255,0.80)" : "#0A1F1C" }}>{author.name}</span>
        <span className="text-[11px]" style={{ color: tc }}>·</span>
        <span className="text-[11px]" style={{ color: tc }}>{date}</span>
        <span className="text-[11px]" style={{ color: tc }}>·</span>
        <span className="flex items-center gap-1 text-[11px]" style={{ color: tc }}><Clock size={10} /> {readTime}</span>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   ARTICLE CARD
══════════════════════════════════════════════════════════ */
function ArticleCard({ article, onTagClick, onOpen, categories = DEFAULT_CATEGORIES }) {
  const color = getCatColor(article.category, categories);
  return (
    <article
      onClick={onOpen}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-[#0A1F1C]/10 cursor-pointer"
    >
      <div className="relative h-48 sm:h-52 overflow-hidden shrink-0">
        <img src={article.photo} alt={article.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A1F1C]/60 to-transparent" />
        <span className="absolute left-4 top-4 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-white" style={{ background: color }}>
          {getCatLabel(article.category, categories)}
        </span>
        <span className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-[10px] text-white/70 backdrop-blur-sm">
          <Eye size={10} /> {article.views}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-serif text-[17px] font-semibold leading-snug text-[#0A1F1C] group-hover:text-[#373461] transition-colors line-clamp-2">
          {article.title}
        </h3>
        <p className="mt-2 flex-1 text-[13px] leading-relaxed text-[#0A1F1C]/60 line-clamp-3">{article.excerpt}</p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {article.tags.slice(0, 2).map(tag => (
            <button key={tag} onClick={(e) => { e.stopPropagation(); onTagClick(tag); }}
              className="rounded-full border border-[#0A1F1C]/8 px-2.5 py-0.5 text-[10px] font-medium text-[#0A1F1C]/50 hover:border-[#373461]/30 hover:text-[#373461] transition-colors">
              {tag}
            </button>
          ))}
        </div>
        <div className="mt-4 border-t border-[#0A1F1C]/6 pt-4 flex items-center justify-between">
          <AuthorChip author={article.author} date={article.date} readTime={article.readTime} />
          <span className="flex items-center gap-1 text-[11px] font-semibold text-[#373461] opacity-0 group-hover:opacity-100 transition-opacity">
            Read <ArrowRight size={11} />
          </span>
        </div>
      </div>
    </article>
  );
}

/* ══════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════ */
export default function BlogPage() {
  const { sections } = usePage().props as any;

  const DEFAULT_HERO = {
    eyebrow: 'Blog & Business Guides',
    title: 'Practical guides for Nigerian',
    title_emphasis: 'business builders.',
    quick_searches: ['CAC Registration', 'CAMA 2020', 'Tax Clearance', 'Annual Returns'],
  };
  const HERO = sections?.hero?.title ? { ...DEFAULT_HERO, ...sections.hero } : DEFAULT_HERO;
  const LABELS = withDefaults(
    {
      searchPlaceholder: "Search articles, guides, topics…",
      featuredLabel: "Featured article",
      mostReadLabel: "Most read this month",
      taggedLabel: "Tagged:",
      clearFiltersLabel: "Clear filters",
      noResultsMessage: "No articles match your search.",
      showAllLabel: "Show all articles",
      subscribedMessage: "You're subscribed! Check your inbox to confirm.",
      emailPlaceholder: "yourname@company.com",
    },
    sections?.labels,
  );
  const quickSearches = HERO.quick_searches?.length ? HERO.quick_searches : DEFAULT_HERO.quick_searches;

  const DEFAULT_NEWSLETTER = {
    eyebrow: 'Free weekly newsletter',
    title: 'CAC updates, compliance guides, and business resources — weekly.',
    subtext: 'Join 8,400+ Nigerian entrepreneurs. No spam. Unsubscribe at any time.',
  };
  const NEWSLETTER = sections?.newsletter?.title ? { ...DEFAULT_NEWSLETTER, ...sections.newsletter } : DEFAULT_NEWSLETTER;

  const CATEGORIES = sections?.categories?.length ? sections.categories : DEFAULT_CATEGORIES;
  const ARTICLES = sections?.articles?.length ? sections.articles : DEFAULT_ARTICLES;
  const GUIDES = sections?.guides?.length
    ? sections.guides.map((g) => ({ ...g, icon: GUIDE_ICON_MAP[g.icon] || BookOpen }))
    : DEFAULT_GUIDES;

  const [activeCategory, setActiveCat] = useState("all");
  const [searchQuery, setSearch] = useState("");
  const [activeTag, setActiveTag] = useState(null);
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [openItem, setOpenItem] = useState(null);

  const featuredArticle = ARTICLES.find(a => a.featured);
  const regularArticles = ARTICLES.filter(a => !a.featured);

  const filteredArticles = useMemo(() => regularArticles.filter(a => {
    const matchCat = activeCategory === "all" || a.category === activeCategory;
    const matchSearch = !searchQuery || a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        a.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        a.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchTag = !activeTag || a.tags.includes(activeTag);
    return matchCat && matchSearch && matchTag;
  }), [activeCategory, searchQuery, activeTag, regularArticles]);

  function handleTagClick(tag) { setActiveTag(p => p === tag ? null : tag); setActiveCat("all"); }
  function handleSubscribe(e) { e.preventDefault(); if (email.trim()) setSubscribed(true); }
  function openArticle(article) { setOpenItem({ item: article, isGuide: false }); }

  return (
    <>
      <Head title="Blog - DAS Formation">
        <link rel="preconnect" href="https://fonts.bunny.net" />
        <link
          href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
          rel="stylesheet"
        />
      </Head>
      <div className="font-sans antialiased bg-white min-h-screen overflow-x-hidden">
        <ScrollMeter containerRef={null} />
        <Header3 />

        {/* ════ HERO ════ */}
        <section className="relative overflow-hidden bg-gradient-to-r from-[#1e1c36] to-[#131123]">
          <div className="relative z-10 mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
            <FadeInOnScroll>
              <div className="flex items-center gap-2 mb-5">
                <span className="h-px w-8 bg-gray-500" />
                <span className="text-xs font-semibold uppercase tracking-widest text-gray-400">{HERO.eyebrow}</span>
              </div>
            </FadeInOnScroll>
            
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <FadeInOnScroll className="lg:col-span-7" delay={100}>
                <h1 className="font-serif text-[1.75rem] leading-tight tracking-tight text-white sm:text-4xl md:text-5xl lg:text-[3.25rem] font-bold sm:font-normal">
                  {HERO.title}{" "}
                  <span className="italic font-normal">{HERO.title_emphasis}</span>
                </h1>
              </FadeInOnScroll>
              
              <FadeInOnScroll className="lg:col-span-5" delay={200}>
                <div className="relative w-full">
                  <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearch(e.target.value)}
                    placeholder={LABELS.searchPlaceholder}
                    className="w-full rounded-xl border border-white/15 bg-white/10 py-3.5 pl-11 pr-10 text-[14px] sm:text-[15px] text-white placeholder:text-white/40 outline-none focus:border-[#D4A954]/50 focus:ring-2 focus:ring-[#D4A954]/20 transition"
                  />
                  {searchQuery && (
                    <button onClick={() => setSearch("")} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40 hover:text-white">
                      <X size={16} />
                    </button>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {quickSearches.map(q => (
                    <button
                      key={q}
                      onClick={() => setSearch(q)}
                      className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-[11px] font-medium text-white/60 hover:border-white/30 hover:text-white transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </FadeInOnScroll>
            </div>
          </div>
        </section>

        {/* ════ FEATURED ARTICLE ════ */}
        {featuredArticle && (
          <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-10 lg:py-16">
            <FadeInOnScroll>
              <div className="flex items-center gap-2 mb-6">
                <span className="h-px w-8 bg-[#373461]" />
                <span className="text-xs font-semibold uppercase tracking-widest text-[#373461]">{LABELS.featuredLabel}</span>
              </div>
              <div
                onClick={() => openArticle(featuredArticle)}
                className="group grid grid-cols-1 gap-0 overflow-hidden rounded-2xl sm:rounded-3xl border border-[#0A1F1C]/8 bg-white shadow-sm transition-all duration-300 hover:shadow-xl hover:shadow-[#0A1F1C]/10 cursor-pointer lg:grid-cols-12"
              >
                <div className="relative h-60 sm:h-72 overflow-hidden lg:col-span-7 lg:h-auto">
                  <img src={featuredArticle.photo} alt={featuredArticle.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#0A1F1C]/20" />
                  <span className="absolute left-4 top-4 sm:left-5 sm:top-5 rounded-full bg-[#373461] px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
                    {getCatLabel(featuredArticle.category, CATEGORIES)}
                  </span>
                </div>
                <div className="flex flex-col p-6 sm:p-8 lg:col-span-5 lg:p-10">
                  <div className="flex items-center gap-2 mb-3 sm:mb-4">
                    <TrendingUp size={14} className="text-[#D4A954]" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#D4A954]">{LABELS.mostReadLabel}</span>
                  </div>
                  <h2 className="font-serif text-xl sm:text-2xl text-[#0A1F1C] leading-snug group-hover:text-[#373461] transition-colors lg:text-3xl font-bold sm:font-semibold">
                    {featuredArticle.title}
                  </h2>
                  <p className="mt-3 flex-1 text-[13px] sm:text-[14px] leading-relaxed text-[#0A1F1C]/65 line-clamp-4 lg:line-clamp-none">
                    {featuredArticle.excerpt}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-1.5 mb-5">
                    {featuredArticle.tags.map(tag => (
                      <button
                        key={tag}
                        onClick={e => { e.stopPropagation(); handleTagClick(tag); }}
                        className="rounded-full border border-[#0A1F1C]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#0A1F1C]/50 hover:border-[#373461]/30 hover:text-[#373461] transition-colors"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-[#0A1F1C]/6 pt-4 flex items-center justify-between">
                    <AuthorChip author={featuredArticle.author} date={featuredArticle.date} readTime={featuredArticle.readTime} />
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#373461] group-hover:gap-2.5 transition-all shrink-0">
                      Read <ArrowRight size={14} />
                    </span>
                  </div>
                </div>
              </div>
            </FadeInOnScroll>
          </section>
        )}

        {/* ════ CATEGORY FILTER + ARTICLES ════ */}
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 sm:pb-16 lg:px-10 lg:pb-20">
          <FadeInOnScroll>
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => { setActiveCat(cat.id); setActiveTag(null); }}
                    className="rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition-all"
                    style={{
                      background: activeCategory === cat.id ? cat.color : "#FFF",
                      borderColor: activeCategory === cat.id ? cat.color : "rgba(10,31,28,0.09)",
                      color: activeCategory === cat.id ? "#fff" : "rgba(10,31,28,0.60)"
                    }}
                  >
                    {cat.label}
                    <span className="ml-1.5 opacity-60">
                      {cat.id === "all" ? regularArticles.length : regularArticles.filter(a => a.category === cat.id).length}
                    </span>
                  </button>
                ))}
              </div>
              {(activeTag || activeCategory !== "all" || searchQuery) && (
                <button
                  onClick={() => { setActiveCat("all"); setActiveTag(null); setSearch(""); }}
                  className="text-[12px] font-semibold text-[#373461] hover:underline self-start sm:self-auto"
                >
                  {LABELS.clearFiltersLabel}
                </button>
              )}
            </div>

            {activeTag && (
              <div className="mb-6 flex items-center gap-2">
                <Tag size={13} className="text-[#373461]" />
                <span className="text-[13px] font-semibold text-[#0A1F1C]">{LABELS.taggedLabel} {activeTag}</span>
                <button onClick={() => setActiveTag(null)} className="ml-1 text-[#0A1F1C]/35 hover:text-[#B3401F]">
                  <X size={13} />
                </button>
              </div>
            )}
          </FadeInOnScroll>

          {filteredArticles.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredArticles.map((article, index) => (
                <FadeInOnScroll key={article.id} delay={(index % 3) * 100}>
                  <ArticleCard article={article} onTagClick={handleTagClick} onOpen={() => openArticle(article)} categories={CATEGORIES} />
                </FadeInOnScroll>
              ))}
            </div>
          ) : (
            <FadeInOnScroll>
              <div className="py-16 text-center rounded-2xl border border-[#0A1F1C]/8 bg-white">
                <BookOpen size={40} className="mx-auto mb-4 text-[#0A1F1C]/20" />
                <p className="text-[15px] font-semibold text-[#0A1F1C]/50">{LABELS.noResultsMessage}</p>
                <button
                  onClick={() => { setSearch(""); setActiveCat("all"); setActiveTag(null); }}
                  className="mt-4 text-[13px] font-semibold text-[#373461] hover:underline"
                >
                  {LABELS.showAllLabel}
                </button>
              </div>
            </FadeInOnScroll>
          )}
        </section>

        {/* ════ NEWSLETTER ════ */}
        <section className="bg-gradient-to-r from-gray-900 to-gray-800">
          <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-14 lg:px-10 lg:py-16">
            <FadeInOnScroll>
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-2">{NEWSLETTER.eyebrow}</p>
                  <h2 className="font-serif text-2xl text-white sm:text-3xl leading-snug font-bold sm:font-semibold">
                    {NEWSLETTER.title}
                  </h2>
                  <p className="mt-3 text-[13px] sm:text-[14px] text-white/60">
                    {NEWSLETTER.subtext}
                  </p>
                </div>
                <div>
                  {subscribed ? (
                    <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-5 py-4">
                      <Mail size={16} className="text-blue-400 shrink-0" />
                      <p className="font-semibold text-white text-[14px]">{LABELS.subscribedMessage}</p>
                    </div>
                  ) : (
                    <form onSubmit={handleSubscribe} className="space-y-3">
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder={LABELS.emailPlaceholder}
                        className="w-full rounded-xl border border-white/15 bg-white/10 px-4 py-3.5 text-[14px] text-white placeholder:text-white/35 outline-none focus:border-white/30 transition"
                      />
                      <button
                        type="submit"
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-[14px] font-semibold text-white hover:bg-blue-500 transition-colors shadow-md"
                      >
                        Subscribe — it's free <ArrowRight size={14} />
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </FadeInOnScroll>
          </div>
        </section>

        {/* ════ ARTICLE / GUIDE MODAL ════ */}
        {openItem && (
          <ArticleModal item={openItem.item} isGuide={openItem.isGuide} onClose={() => setOpenItem(null)} categories={CATEGORIES} />
        )}
      </div>

      <CTAFooter />
    </>
  );
}