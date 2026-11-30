import { localizeNairaText } from '@/lib/currency';
import React, { useState, useRef, useEffect } from "react";
import {
  ChevronDown, Search, ArrowRight, Phone, Mail,
  Menu, X, FileText, Building2, Receipt, Shield,
  MapPin, Palette, Users, Globe2, BadgeCheck,
  MessageCircle, HelpCircle, CheckCircle2,
} from "lucide-react";
import CTAFooter from "@/components/ui/cta-footer";
import { withDefaults } from "@/lib/section-content";
import { Head, usePage } from "@inertiajs/react";
import ScrollMeter from "@/components/ui/scroll-meter";
import Header3 from "@/components/ui/header-3";

// Section content comes from the pages module (see Admin > Website
// Pages > FAQs) rather than being hardcoded here. Icons are stored as
// plain strings (e.g. "HelpCircle") since JSON can't hold a component
// reference — this maps that string back to the actual icon component.
const ICON_MAP = {
  HelpCircle, Building2, FileText, MapPin, Shield, Receipt, Palette, Users,
};

/**
 * Formation — FAQs Page
 * Updated: Responsive across screen sizes + on-scroll reveal animations.
 */

/* ══════════════════════════════════════════════════════════
   SCROLL ANIMATION WRAPPER COMPONENT
══════════════════════════════════════════════════════════ */
function FadeInSection({ children, className = "", delay = 0 }) {
  const [isVisible, setVisible] = useState(false);
  const domRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            if (domRef.current) observer.unobserve(domRef.current);
          }
        });
      },
      { threshold: 0.1 }
    );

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
   FAQ CATEGORIES & DATA
══════════════════════════════════════════════════════════ */
// Fallback content, used only if this page hasn't been seeded/edited in
// the pages module yet (see PageContentSeeder / Admin > Website Pages).
const DEFAULT_FAQ_CATEGORIES = [
  { id: "all",         label: "All Questions",       icon: HelpCircle,  color: "#34325d" },
  { id: "formation",   label: "Business Formation",  icon: Building2,   color: "#34325d" },
  { id: "packages",    label: "Packages & Pricing",  icon: FileText,    color: "#34325d" },
  { id: "address",     label: "Virtual Address",     icon: MapPin,      color: "#34325d" },
  { id: "compliance",  label: "Compliance",          icon: Shield,      color: "#34325d" },
  { id: "tax",         label: "Tax & Finance",       icon: Receipt,     color: "#34325d" },
  { id: "branding",    label: "Branding & Digital",  icon: Palette,     color: "#34325d" },
  { id: "support",     label: "Support & Process",   icon: Users,       color: "#34325d" },
];

const DEFAULT_FAQS = [
  /* ── BUSINESS FORMATION ── */
  {
    id: 1,
    category: "formation",
    question: "What is the difference between a business name and a private limited company?",
    answer: "A business name registration creates a legally recognised trading identity for a sole trader or informal partnership — but it does not create a separate legal entity. The owner remains personally liable for all business debts. A Private Limited Company (Ltd), on the other hand, is an entirely separate legal entity that shields its directors and shareholders from personal liability up to the amount of their unpaid share capital. If you intend to raise investment, take on employees formally, tender for institutional contracts, or operate in a regulated sector, a Private Limited Company is the appropriate structure.",
  },
  {
    id: 2,
    category: "formation",
    question: "How long does business registration take?",
    answer: "Business name registrations through Formation are typically completed within 24–48 working hours. Private Limited Company incorporations take 5–7 working days. Incorporated Trustee (NGO) registrations take 30–45 days due to the mandatory 28-day newspaper publication period required by CAMA 2020. Limited Liability Partnerships take 7–10 working days. All timelines are subject to CAC processing times, which can occasionally vary.",
  },
  {
    id: 3,
    category: "formation",
    question: "Can a foreigner register a business in Nigeria?",
    answer: "Yes. Foreign nationals can be directors and shareholders of Nigerian companies. There is no restriction on foreign ownership of Private Limited Companies in most sectors (though some regulated industries such as broadcasting, maritime, and defence have foreign ownership limits). Foreign directors must provide apostilled or notarised copies of their identification documents. Formation handles foreign director KYC requirements as part of our standard incorporation service.",
  },
  {
    id: 4,
    category: "formation",
    question: "What documents do I need to register a company in Nigeria?",
    answer: "For a Private Limited Company, you will need: a valid government-issued ID (National ID, international passport, or driver's licence) and a utility bill not older than 3 months for each director and shareholder; your proposed company name (we conduct the availability search); and your proposed share allocation between shareholders. For business names, the requirements are lighter — just a valid ID and utility bill for the registering individual. Formation prepares all statutory documents (MEMART, CAC forms, director resolutions) on your behalf.",
  },
  {
    id: 5,
    category: "formation",
    question: "What is a Memorandum and Articles of Association (MEMART)?",
    answer: "A Memorandum and Articles of Association is the constitutional document of a Nigerian company. The Memorandum sets out the company's name, registered office, objects (what the company is authorised to do), and liability of members. The Articles govern the internal management of the company — how directors are appointed, how shares are transferred, how meetings are conducted, and how decisions are made. Formation's lawyers draft a bespoke MEMART for every company incorporation, tailored to your business model and intended activities.",
  },
  {
    id: 6,
    category: "formation",
    question: "What is an RC number and when will I receive it?",
    answer: "An RC Number (Registration Certificate Number) is the unique identifier assigned by the Corporate Affairs Commission to every incorporated company in Nigeria. It is your company's permanent reference number — used on all CAC correspondence, bank applications, contracts, and regulatory filings. For Private Limited Company incorporations processed through Formation, you will receive your RC number along with your Certificate of Incorporation, typically within 5–7 working days of submission.",
  },
  {
    id: 7,
    category: "formation",
    question: "Can I register a business with one director?",
    answer: "Yes. One of the key changes introduced by CAMA 2020 is that a Private Limited Company can now be incorporated with a single director and a single shareholder — the same individual can hold both roles. This ended the requirement for a nominal second director that many sole founders previously had to include to satisfy the old law. Formation handles single-director company incorporations as a standard service.",
  },
  {
    id: 8,
    category: "formation",
    question: "What is the difference between an LLP and a Private Limited Company?",
    answer: "Both structures provide limited liability protection, but they differ in two important ways. First, tax treatment: a Limited Liability Partnership is not subject to Company Income Tax at the entity level — profits flow through to individual partners and are taxed as personal income. A Private Limited Company pays Company Income Tax on its profits. Second, governance: an LLP is governed by an LLP Agreement (a more flexible document than a MEMART), making it more suitable for professional service partnerships where bespoke profit-sharing and management arrangements are needed.",
  },
  {
    id: 9,
    category: "formation",
    question: "How do I register an NGO in Nigeria?",
    answer: "NGOs, churches, mosques, community associations, and charitable foundations register as Incorporated Trustees under Part F of CAMA 2020. The process involves: preparing a Constitution (the organisation's governing document), publishing a notice of intention to register in two national newspapers, waiting 28 days for any public objections, and then filing with the CAC. Formation manages the entire process — including newspaper publication, Constitution drafting, and CAC filings — from ₦90,000 all-inclusive.",
  },

  /* ── PACKAGES & PRICING ── */
  {
    id: 10,
    category: "packages",
    question: "What is included in the Starter package?",
    answer: "The Formation Starter package includes: business name or company registration, name reservation, CAC processing, Certificate of Registration, a status report, TIN registration, and a free business consultation. It is designed for first-time entrepreneurs, freelancers, and small businesses looking for a simple, affordable way to establish their business identity quickly. The Starter package is priced from ₦45,000 — all CAC statutory fees included.",
  },
  {
    id: 11,
    category: "packages",
    question: "What does the Growth package include that the Starter does not?",
    answer: "The Growth package builds on the Starter with full Private Limited Company incorporation (RC number), a custom Memorandum and Articles of Association, Share Capital Registration, VAT registration, one Trademark Registration, a Corporate Seal, a Corporate Email setup, and a bank-ready KYC folder. It is the recommended package for businesses seeking investment, corporate banking relationships, or government contracts. The Growth package is priced from ₦120,000.",
  },
  {
    id: 12,
    category: "packages",
    question: "What is the Launch package and who is it for?",
    answer: "The Launch package is Formation's most comprehensive offering — combining company incorporation with brand identity, digital setup, and address services. It includes everything in the Growth package plus: a 12-month registered business address, virtual office, domain registration, corporate email, professional logo design, a brand identity kit, and a business website. It is designed for businesses that want to launch fully prepared — incorporated, branded, and with a live digital presence — from day one. Priced from ₦280,000.",
  },
  {
    id: 13,
    category: "packages",
    question: "Are all CAC fees included in your package prices?",
    answer: "Yes, without exception. Every Formation package price is all-inclusive of CAC statutory filing fees, government charges, and document courier delivery. There are no hidden charges, no invoice surprises, and no additional fees required to complete your registration. What you see on our packages page is exactly what you pay.",
  },
  {
    id: 14,
    category: "packages",
    question: "Can I upgrade my package after registration?",
    answer: "Yes. Clients who start with the Starter package can upgrade to Growth or Launch at any time. You pay only the difference between the packages (pro-rated if you are within 30 days of your initial registration). Formation handles all additional filings — the upgrade from business name to Private Limited Company, for example, requires a full new incorporation, which Formation manages seamlessly. Contact your advisor to discuss an upgrade.",
  },
  {
    id: 15,
    category: "packages",
    question: "Do you offer payment plans?",
    answer: "For our Growth and Launch packages, Formation offers a split-payment arrangement: 60% on engagement and 40% on certificate delivery. For the Starter package, full payment is required upfront given the short turnaround time. For custom or enterprise engagements, payment terms are agreed individually. Contact our team to discuss payment options for your specific situation.",
  },
  {
    id: 16,
    category: "packages",
    question: "What add-on services can I purchase alongside a package?",
    answer: "Formation offers a full marketplace of add-on services including: annual returns filing, payroll and bookkeeping, virtual personal assistant, call answering, CAMA 2020 compliance audit, tax clearance certificate processing, trademark registration in additional classes, NDPA compliance assistance, export licence support, digital marketing services, and additional website pages. Add-ons can be selected individually or bundled — contact your advisor for a custom quote.",
  },

  /* ── VIRTUAL ADDRESS ── */
  {
    id: 17,
    category: "address",
    question: "What is a virtual business address and why do I need one?",
    answer: "A virtual business address is a professionally maintained physical address in a prime commercial location that your business uses as its registered office — without leasing a physical space there. CAMA 2020 requires every registered company to have a registered office address to which CAC correspondence can be delivered. A Formation virtual address satisfies this requirement while keeping your home address off public CAC records. It also gives your business the credibility of a Ikoyi, Maitama, or GRA address on your website, business cards, and invoices.",
  },
  {
    id: 18,
    category: "address",
    question: "In which cities is Formation's registered address service available?",
    answer: "Formation's registered address service is currently available in Lagos (Ikoyi), Abuja (Maitama), and Port Harcourt (GRA Phase 2). We are expanding to Kano and Enugu in 2026. Each address is a professionally managed, commercially active office — not a mailbox-only facility. Clients using a Formation address can book meeting rooms at their chosen location by the hour through our client portal.",
  },
  {
    id: 19,
    category: "address",
    question: "How does the mail handling service work?",
    answer: "Every item of physical mail addressed to your Formation registered address is received by our mail handling team, logged, scanned at high resolution, and uploaded to your secure Formation document portal. You receive a WhatsApp notification and email with the scan attached — typically within 2–3 hours of the mail arriving. Time-sensitive items (court documents, CAC notices, FIRS correspondence) are flagged as Priority and notified immediately. Original documents are retained for 60 days and then forwarded to your physical address on your chosen schedule (monthly or quarterly).",
  },
  {
    id: 20,
    category: "address",
    question: "Can I use a Formation address on my CAC certificate?",
    answer: "Yes. Formation's registered addresses are fully CAC-compliant and can be used as your company's registered office address on your Certificate of Incorporation, your MEMART, your annual returns, and all CAC correspondence. If you incorporate with Formation and choose to add a virtual address, we register the address with the CAC simultaneously — so your certificate arrives with the correct address from day one.",
  },
  {
    id: 21,
    category: "address",
    question: "Can I book a meeting room at my Formation address?",
    answer: "Yes. All Formation registered address clients have access to professionally equipped meeting rooms at their chosen office location, bookable by the hour through our client portal. Rooms are equipped with a display screen, high-speed Wi-Fi, stationery, and refreshment service on request. Our front-of-house team greets your guests and manages visitor sign-in. Meeting room credits are included in the virtual address subscription; additional hours are available at member rates.",
  },
  {
    id: 22,
    category: "address",
    question: "What happens if I cancel my virtual address subscription?",
    answer: "We provide 60 days' notice before any address service is discontinued. During this period, you can migrate your registered office address to another provider or a physical premises. Formation handles the CAC change-of-address filing (Form CAC 3) on your behalf at no additional cost, ensuring your company's records with the CAC remain accurate. We also forward all outstanding mail during the transition period.",
  },

  /* ── COMPLIANCE ── */
  {
    id: 23,
    category: "compliance",
    question: "What are annual returns and when must I file them?",
    answer: "Annual returns are a mandatory CAC filing confirming your company's current details — directors, shareholders, registered address, and share capital — and that the company remains active and compliant. Under CAMA 2020, annual returns must be filed within 42 days of your Annual General Meeting. Most companies hold their AGM within 6 months of their financial year end. Late filing attracts a penalty of ₦3,000 per month per company. Formation's annual returns service starts from ₦25,000 and includes preparation, e-filing, and confirmation receipt.",
  },
  {
    id: 24,
    category: "compliance",
    question: "What is a CAMA 2020 compliance audit?",
    answer: "A CAMA 2020 compliance audit is a structured review of your company's compliance posture against the requirements of the Companies and Allied Matters Act 2020. Formation's audit covers: your statutory register maintenance, director and shareholder filing accuracy, share capital records, MEMART currency, annual returns history, and any structural changes that require CAC notification. The output is a written audit report (typically 10–15 pages) with findings and a 12-month remediation roadmap.",
  },
  {
    id: 25,
    category: "compliance",
    question: "What happens if my company is struck off the CAC register?",
    answer: "A company that consistently fails to file annual returns may be struck off the CAC register — effectively ceasing to exist as a legal entity. This can result in: bank accounts being frozen or closed, inability to enter contracts, loss of any property held in the company's name, and personal liability for directors for transactions carried out in the company's name after striking off. If your company has been struck off, Formation can manage the restoration process — filing outstanding returns, paying applicable penalties, and applying to the CAC for restoration.",
  },
  {
    id: 26,
    category: "compliance",
    question: "Does Formation handle NDPA (data protection) compliance?",
    answer: "Yes. Formation's compliance practice includes NDPA (Nigeria Data Protection Act 2023) advisory services covering: data mapping and Records of Processing Activities (ROPA), Data Protection Policy drafting, Privacy Notice preparation for your website and client-facing documents, Data Subject Request procedures, and a fractional Data Protection Officer (DPO) service on a monthly retainer. We also manage your annual NDPC registration where required.",
  },
  {
    id: 27,
    category: "compliance",
    question: "Can Formation handle changes to my company's directors or shareholders?",
    answer: "Yes. Changes in director appointments, resignations, or share transfers must be notified to the CAC within specified statutory timeframes (typically 15 days). Formation files the relevant CAC forms (Form CAC 7 for director changes, Form CAC 2.3 for share transfers), prepares the necessary board or shareholder resolutions, and updates your statutory registers accordingly. Director and shareholder change filings are available from ₦18,000 per change.",
  },

  /* ── TAX & FINANCE ── */
  {
    id: 28,
    category: "tax",
    question: "What is a Tax Identification Number (TIN) and does my business need one?",
    answer: "A Tax Identification Number is a unique reference number issued by the Federal Inland Revenue Service (FIRS) to every business and individual in Nigeria. Every registered business must have a TIN — it is required to open a corporate bank account, file any tax return, apply for a Tax Clearance Certificate, and tender for government contracts. For newly incorporated companies, TIN registration is completed as part of the Formation incorporation process. For existing businesses without a TIN, Formation handles standalone TIN registration.",
  },
  {
    id: 29,
    category: "tax",
    question: "When does my business need to register for VAT?",
    answer: "VAT registration becomes mandatory when your business's annual turnover from taxable supplies reaches ₦25 million (as introduced by the Finance Act 2019). If you expect to reach this threshold during the current year, you should register proactively — late registration attracts a penalty of ₦50,000 for the first month and ₦25,000 for each subsequent month. Once registered, you must charge VAT at 7.5% on taxable supplies, file monthly VAT returns by the 21st, and remit net VAT to the FIRS.",
  },
  {
    id: 30,
    category: "tax",
    question: "How do I get a Tax Clearance Certificate?",
    answer: "A Tax Clearance Certificate (TCC) confirms that a business has met all its federal tax obligations for the three preceding tax years. To obtain one: your FIRS TIN must be active, tax returns must be filed for all three preceding years, and all assessed tax liabilities must be settled. Formation manages the complete TCC process — verifying TIN status, filing any outstanding returns, advising on liability regularisation, and submitting the formal TCC application to your FIRS Tax Office. Processing typically takes 2–4 weeks.",
  },
  {
    id: 31,
    category: "tax",
    question: "What is Company Income Tax and what rate does my business pay?",
    answer: "Company Income Tax (CIT) is levied on the profits of Nigerian companies at three rates under the Finance Act: small companies with annual turnover below ₦25 million pay 0%, medium companies with turnover between ₦25 million and ₦100 million pay 20%, and large companies above ₦100 million pay 30%. CIT returns are due within 6 months of your financial year end. Formation's tax advisory team handles CIT computation, return preparation, and FIRS submission.",
  },
  {
    id: 32,
    category: "tax",
    question: "Does Formation offer payroll and bookkeeping services?",
    answer: "Yes. Formation's accounting services include: monthly bookkeeping (recording all income and expense transactions, bank reconciliation, and monthly P&L and Balance Sheet delivery), ledger maintenance (IFRS-compliant, audit-ready records), and payroll processing (calculating PAYE, pension, NHF, and NSITF deductions; generating payslips; and remitting contributions to all relevant agencies on schedule). Monthly bookkeeping starts from ₦45,000 for businesses with up to 50 monthly transactions.",
  },

  /* ── BRANDING & DIGITAL ── */
  {
    id: 33,
    category: "branding",
    question: "What is included in the logo design service?",
    answer: "Formation's logo design service includes: a brand discovery brief session, three initial concept presentations (wordmark, lettermark, and symbol directions), unlimited revision rounds until you are satisfied, a full brand colour palette (HEX, RGB, CMYK, Pantone), a typography system (primary and secondary typefaces), brand usage guidelines (20+ page PDF), and a complete file export kit in AI, EPS, SVG, PDF, PNG, and JPEG — across all colour variants and sizes, including a favicon. The service starts from ₦85,000.",
  },
  {
    id: 34,
    category: "branding",
    question: "How long does a logo design project take?",
    answer: "Formation's logo design process typically takes 7–10 working days from brief sign-off to initial concept presentation, plus additional time for revision rounds depending on your feedback. Most projects are completed within 3–4 weeks in total. If you have a specific launch deadline, please mention it at the outset and we will structure the project timeline to accommodate it.",
  },
  {
    id: 35,
    category: "branding",
    question: "What does the business website service include?",
    answer: "Formation's business website service includes: up to 8 custom-designed, mobile-first pages; responsive layout tested across all major devices and browsers; contact and enquiry form integration; WhatsApp chat widget; Google Analytics 4 and Search Console setup; on-page SEO structure (meta tags, schema, sitemap); SSL certificate; 12 months of hosting on a Nigerian and international CDN; and 30 days of post-launch support. The service starts from ₦180,000.",
  },
  {
    id: 36,
    category: "branding",
    question: "Can I get a brand identity kit without a full logo project?",
    answer: "The brand identity kit (colour palette, typography guide, brand usage standards) is designed to be built on top of an existing logo — either designed by Formation or an existing mark you already hold. If you have a logo but lack a formalised identity system, Formation can produce the surrounding brand standards. If you need a logo from scratch, our logo design service includes the full identity system as standard.",
  },
  {
    id: 37,
    category: "branding",
    question: "Do you offer domain registration and professional email setup?",
    answer: "Yes. Formation registers your preferred domain name (.com.ng, .ng, .com, and other extensions) and handles DNS configuration, SSL certificate issuance, and annual renewal management. Professional email accounts are set up on Google Workspace (info@yourcompany.ng, ceo@yourcompany.ng, etc.) or Microsoft 365, depending on your preference. Setup includes domain verification, MX record configuration, spam filtering, and email signature templates.",
  },

  /* ── SUPPORT & PROCESS ── */
  {
    id: 38,
    category: "support",
    question: "What happens after I place my order with Formation?",
    answer: "After you complete your registration form and payment, you will receive an order confirmation email within 15 minutes. A named Formation advisor is assigned to your case and will contact you within 1 business hour (during business hours) to introduce themselves and confirm the details of your engagement. You will receive real-time status updates by email and WhatsApp as your application progresses through the CAC. When your certificate is issued, it is scanned and emailed to you immediately, followed by courier delivery of the original within 3–5 working days.",
  },
  {
    id: 39,
    category: "support",
    question: "What do I do if my CAC application is rejected?",
    answer: "Formation's filing accuracy rate exceeds 99%. In the rare event of a CAC rejection — typically due to a name conflict identified during processing or a change in CAC documentation requirements — Formation refiles at no additional charge. We respond to CAC queries within 24 hours and handle all correspondence with the Registry on your behalf. You are kept informed of the situation and resolution timeline throughout.",
  },
  {
    id: 40,
    category: "support",
    question: "How do I contact my Formation advisor?",
    answer: "Every Formation client is assigned a named advisor who is reachable by WhatsApp, email, and phone during business hours (Monday–Friday, 8am–6pm WAT). Your advisor's direct contact details are shared in your onboarding email. For urgent matters outside business hours, Formation maintains a duty phone line that is monitored for time-sensitive regulatory or banking queries. You can also manage your documents and track your registration status through the Formation client portal.",
  },
  {
    id: 41,
    category: "support",
    question: "Do you offer refunds if I change my mind?",
    answer: "Formation's refund policy is as follows: full refund if you cancel before any CAC work has commenced (typically within 2 hours of order for Starter, 4 hours for Growth/Launch); 50% refund if name reservation has been completed but no CAC filing has been submitted; no refund once a CAC filing has been submitted, as the statutory fees paid to the CAC are non-refundable. For brand and digital services (logo, website), refunds are available in full before the discovery brief begins, and at 50% before initial concepts are presented.",
  },
  {
    id: 42,
    category: "support",
    question: "Does Formation offer ongoing support after my business is registered?",
    answer: "Yes. All Formation clients receive free lifetime customer support for queries relating to their initial registration. For ongoing compliance obligations — annual returns, director changes, VAT filing, payroll, and more — Formation offers these as subscription services or one-off engagements. Our advisory team is available for consultations on CAMA compliance, tax planning, corporate restructuring, and regulatory questions for both existing and new clients.",
  },
  {
    id: 43,
    category: "support",
    question: "Are Formation's services available outside Lagos?",
    answer: "Yes. Formation is a pan-Nigeria service. We have physical offices in Lagos (Ikoyi), Abuja (Maitama), and Port Harcourt (GRA Phase 2), and our CAC e-filing capability means we can handle registrations for businesses based anywhere in Nigeria — and for Nigerian diaspora clients based overseas. Our advisory team serves clients across all 36 states and the FCT. Mail handling and meeting room services are available at our three office locations.",
  },
  {
    id: 44,
    category: "support",
    question: "How does the free business consultation work?",
    answer: "The free business consultation is a 30-minute video or phone call with a Formation advisor, available to all prospective and existing clients. No registration or payment is required to book. During the consultation, your advisor will discuss your business model, recommend the appropriate entity type and package, outline the registration process, and answer any specific questions about compliance, tax, branding, or other services. To book, contact us by phone, WhatsApp, or email — or use the booking link on our website.",
  },
];

/* ══════════════════════════════════════════════════════════
   ACCORDION ITEM
══════════════════════════════════════════════════════════ */
function AccordionItem({ faq, index, isOpen, onToggle, color }) {
  return (
    <div className={`border-b last:border-0 ${isOpen ? "border-[#0A1F1C]/10" : "border-[#0A1F1C]/6"}`}>
      <button
        onClick={onToggle}
        className="flex w-full items-start justify-between gap-3 py-4 sm:py-5 text-left"
        aria-expanded={isOpen}
      >
        <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
          <span
            className="mt-0.5 flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-full text-[9px] sm:text-[10px] font-bold"
            style={{
              background: isOpen ? color + "18" : "rgba(10,31,28,0.06)",
              color: isOpen ? color : "rgba(10,31,28,0.35)",
            }}
          >
            {String(index + 1).padStart(2, "0")}
          </span>
          <span
            className="text-[14px] sm:text-[15px] font-semibold leading-snug transition-colors"
            style={{ color: isOpen ? "#0A1F1C" : "rgba(10,31,28,0.80)" }}
          >
            {faq.question}
          </span>
        </div>
        <span
          className="flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full transition-all duration-300"
          style={{
            background: isOpen ? color : "rgba(10,31,28,0.06)",
            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
          }}
        >
          <ChevronDown size={14} className={isOpen ? "text-white" : "text-[#0A1F1C]/40"} />
        </span>
      </button>

      <div
        style={{
          display: "grid",
          gridTemplateRows: isOpen ? "1fr" : "0fr",
          transition: "grid-template-rows 0.35s cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        <div style={{ overflow: "hidden" }}>
          <div className="pb-4 sm:pb-5 pl-7 sm:pl-9 pr-1 sm:pr-2">
            <p className="text-[13px] sm:text-[14px] leading-relaxed text-[#0A1F1C]/65">{localizeNairaText(faq.answer)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════ */
export default function FAQsPage() {
  const { sections } = usePage().props as any;

  const DEFAULT_HERO = {
    eyebrow: 'Help Centre',
    title: 'Frequently asked',
    title_emphasis: 'questions.',
    intro: "Answers to the most common questions about business registration, packages, compliance, tax, virtual addresses, and Formation's services.",
    updated_label: 'Updated June 2025',
  };
  const HERO = sections?.hero?.title ? { ...DEFAULT_HERO, ...sections.hero } : DEFAULT_HERO;

  const LABELS = withDefaults(
    {
      browseLabel: "Browse by topic",
      noResultsTitle: "No questions match your search.",
      noResultsHint: "Try different keywords or browse all categories.",
      showAllLabel: "Show all questions",
    },
    sections?.labels,
  );
  const CONTACT = withDefaults(
    {
      title: "Still have questions?",
      body: "Our advisors are available Mon–Fri, 8am–6pm WAT.",
      phoneLabel: "0800 123 4567",
      phoneHref: "tel:+2348001234567",
      emailLabel: "hello@formation.ng",
      emailHref: "mailto:hello@formation.ng",
    },
    sections?.contact_card,
  );
  const GLANCE = withDefaults({ label: "Formation at a glance" }, sections?.glance);
  const GLANCE_STATS: { v: string; l: string }[] = sections?.glance?.items?.length
    ? sections.glance.items
    : [
        { v: "5,200+", l: "Businesses registered" },
        { v: "48 hrs", l: "Avg. name registration" },
        { v: "99%", l: "Filing accuracy rate" },
        { v: "₦0", l: "Hidden charges — ever" },
      ];

  const FAQ_CATEGORIES = sections?.categories?.length
    ? sections.categories.map((cat) => ({ ...cat, icon: ICON_MAP[cat.icon] || HelpCircle }))
    : DEFAULT_FAQ_CATEGORIES;
  const FAQS = sections?.faq_items?.length ? sections.faq_items : DEFAULT_FAQS;

  const [activeCategory, setActiveCat] = useState("all");
  const [searchQuery, setSearch]       = useState("");
  const [openIds, setOpenIds]          = useState({});

  /* Filter FAQs */
  const filtered = FAQS.filter((f) => {
    const matchCat    = activeCategory === "all" || f.category === activeCategory;
    const q           = searchQuery.toLowerCase();
    const matchSearch = !q || f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  /* Counts per category */
  const counts = FAQ_CATEGORIES.reduce((acc, cat) => {
    acc[cat.id] = cat.id === "all"
      ? FAQS.length
      : FAQS.filter(f => f.category === cat.id).length;
    return acc;
  }, {});

  function toggleItem(id) {
    setOpenIds(prev => ({ ...prev, [id]: !prev[id] }));
  }

  /* Auto-open first result when search changes */
  useEffect(() => {
    if (searchQuery && filtered.length > 0) {
      setOpenIds({ [filtered[0].id]: true });
    }
  }, [searchQuery]);

  return (
    <>
      <Head title="Meet the team at DAS Formation">
        <link rel="preconnect" href="https://fonts.bunny.net" />
        <link
          href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
          rel="stylesheet"
        />
      </Head>
      <div className="font-sans antialiased bg-white overflow-x-hidden">
        <ScrollMeter containerRef={null} />
        <Header3 />

        {/* ════ HERO ════ */}
        <section className="relative overflow-hidden bg-gradient-to-r from-[#27264b] to-[#0a0921]">
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-10 sm:py-16 lg:px-10 lg:py-20">
            <FadeInSection>
              <div className="grid grid-cols-1 items-center">
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <span className="h-px w-8 bg-gray-400" />
                    <span className="text-xs font-semibold uppercase tracking-widest text-gray-400">{HERO.eyebrow}</span>
                  </div>
                  <h1 className="font-serif text-[1.75rem] leading-tight sm:text-5xl lg:text-[3.5rem] tracking-tight text-white font-bold sm:font-normal">
                    {HERO.title} <span className="italic">{HERO.title_emphasis}</span>
                  </h1>
                  <p className="mt-4 sm:mt-5 text-sm sm:text-base lg:text-[17px] leading-relaxed text-white/60 max-w-3xl">
                    {HERO.intro}
                  </p>
                  <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
                    {[`${FAQS.length} questions answered`, `${FAQ_CATEGORIES.length - 1} categories`, HERO.updated_label].map(t => (
                      <span key={t} className="flex items-center gap-1.5 text-xs sm:text-[13px] text-white/45">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#D4A954]" />{t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </FadeInSection>
          </div>
        </section>

        {/* ════ CATEGORY TABS + ACCORDION ════ */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-10 sm:py-16 lg:px-10 lg:py-20">
          <div className="flex flex-col gap-8 lg:flex-row lg:gap-14">

            {/* ── Category nav (Responsive: Scrollable on mobile, Sticky sidebar on desktop) ── */}
            <aside className="w-full shrink-0 lg:w-64 xl:w-72 lg:sticky lg:top-28 lg:h-[80vh] lg:overflow-y-auto">
              <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">{LABELS.browseLabel}</p>
              
              <nav className="flex flex-row overflow-x-auto pb-2 sm:pb-0 gap-2 lg:flex-col lg:gap-1 no-scrollbar">
                {FAQ_CATEGORIES.map(cat => {
                  const Icon = cat.icon;
                  const isActive = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => { setActiveCat(cat.id); setSearch(""); setOpenIds({}); }}
                      className="flex shrink-0 items-center gap-2.5 sm:gap-3 rounded-xl px-3.5 py-2.5 text-left transition-all duration-150"
                      style={{
                        background: isActive ? cat.color + "12" : "transparent",
                        border: isActive ? `1px solid ${cat.color}25` : "1px solid transparent",
                      }}
                    >
                      <span
                        className="flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg"
                        style={{ background: isActive ? cat.color + "20" : "rgba(10,31,28,0.06)" }}
                      >
                        <Icon size={14} style={{ color: isActive ? cat.color : "rgba(10,31,28,0.40)" }} />
                      </span>
                      <span
                        className="text-[12px] sm:text-[13px] font-semibold leading-snug whitespace-nowrap lg:whitespace-normal"
                        style={{ color: isActive ? cat.color : "rgba(10,31,28,0.60)" }}
                      >
                        {cat.label}
                      </span>
                      <span
                        className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          background: isActive ? cat.color + "20" : "rgba(10,31,28,0.06)",
                          color: isActive ? cat.color : "rgba(10,31,28,0.35)",
                        }}
                      >
                        {counts[cat.id]}
                      </span>
                    </button>
                  );
                })}
              </nav>

              {/* Sidebar contact card */}
              <div className="mt-8 hidden lg:block rounded-2xl border border-[#34325d]/20 bg-[#34325d]/5 p-5">
                <MessageCircle size={18} className="text-[#34325d] mb-3" />
                <p className="font-semibold text-[#0A1F1C] text-[14px]">{CONTACT.title}</p>
                <p className="mt-1 text-[12px] text-[#0A1F1C]/55">{CONTACT.body}</p>
                <div className="mt-4 space-y-2">
                  <a href={CONTACT.phoneHref} className="flex items-center gap-2 text-[12px] font-semibold text-[#34325d] hover:text-[#09573F] transition-colors">
                    <Phone size={12} /> {CONTACT.phoneLabel}
                  </a>
                  <a href={CONTACT.emailHref} className="flex items-center gap-2 text-[12px] font-semibold text-[#34325d] hover:text-[#09573F] transition-colors">
                    <Mail size={12} /> {CONTACT.emailLabel}
                  </a>
                </div>
              </div>
            </aside>

            {/* ── Right: FAQ accordion ── */}
            <div className="flex-1 min-w-0">
              <FadeInSection>
                {/* Section header */}
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-xl sm:text-2xl text-[#0A1F1C] font-bold sm:font-semibold">
                      {searchQuery
                        ? `Results for "${searchQuery}"`
                        : FAQ_CATEGORIES.find(c => c.id === activeCategory)?.label ?? "All Questions"}
                    </h2>
                    <p className="mt-1 text-xs sm:text-[13px] text-[#0A1F1C]/45">
                      <span>{filtered.length} question{filtered.length !== 1 ? "s" : ""}</span>
                      {(searchQuery || activeCategory !== "all") && (
                        <button
                          onClick={() => { setSearch(""); setActiveCat("all"); setOpenIds({}); }}
                          className="ml-2 text-[#34325d] hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </p>
                  </div>
                  {filtered.length > 0 && (
                    <button
                      onClick={() => {
                        const allOpen = filtered.every(f => openIds[f.id]);
                        const next = {};
                        filtered.forEach(f => { next[f.id] = !allOpen; });
                        setOpenIds(next);
                      }}
                      className="text-xs font-semibold text-[#34325d] hover:text-[#34325d] transition-colors"
                    >
                      {filtered.every(f => openIds[f.id]) ? "Collapse all" : "Expand all"}
                    </button>
                  )}
                </div>

                {/* Accordion */}
                {filtered.length > 0 ? (
                  <div className="rounded-2xl sm:rounded-3xl border border-[#0A1F1C]/8 bg-white px-4 sm:px-6 py-1 sm:py-2 shadow-xs">
                    {filtered.map((faq, i) => (
                      <AccordionItem
                        key={faq.id}
                        faq={faq}
                        index={i}
                        isOpen={!!openIds[faq.id]}
                        onToggle={() => toggleItem(faq.id)}
                        color={FAQ_CATEGORIES.find(c => c.id === faq.category)?.color ?? "#34325d"}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl sm:rounded-3xl border border-[#0A1F1C]/8 bg-white py-14 text-center shadow-xs px-4">
                    <HelpCircle size={36} className="mx-auto mb-3 text-[#0A1F1C]/20" />
                    <p className="text-sm sm:text-[15px] font-semibold text-[#0A1F1C]/50">{LABELS.noResultsTitle}</p>
                    <p className="mt-1 text-xs sm:text-[13px] text-[#0A1F1C]/35">{LABELS.noResultsHint}</p>
                    <button
                      onClick={() => { setSearch(""); setActiveCat("all"); }}
                      className="mt-4 text-xs sm:text-[13px] font-semibold text-[#34325d] hover:underline"
                    >
                      {LABELS.showAllLabel}
                    </button>
                  </div>
                )}
              </FadeInSection>
            </div>
          </div>
        </section>

        {/* ════ QUICK FACTS STRIP ════ */}
        <section className="bg-gray-100 border-t border-gray-200">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 sm:py-14 lg:px-10 lg:py-16">
            <FadeInSection>
              <p className="mb-6 sm:mb-8 text-center text-[10px] sm:text-xs font-bold uppercase tracking-widest text-[#34325d]">
                {GLANCE.label}
              </p>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-4">
                {GLANCE_STATS.map(({ v, l }, idx) => (
                  <div key={idx} className="rounded-xl sm:rounded-2xl border border-[#34325d]/20 bg-white p-4 sm:p-5 text-center shadow-2xs">
                    <p className="font-serif text-2xl sm:text-3xl font-bold" style={{ color: "#34325d" }}>{v}</p>
                    <p className="mt-1 text-xs sm:text-[12px] text-[#34325d]">{l}</p>
                  </div>
                ))}
              </div>
            </FadeInSection>
          </div>
        </section>
      </div>

      <CTAFooter />
    </>
  );
}