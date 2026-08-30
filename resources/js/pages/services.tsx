import { Head, Link, usePage } from '@inertiajs/react';
import React, { useState, useEffect, useRef } from "react";
import {
    Palette, MapPin, Users, Calculator, FileText, Landmark,
    Building2, Banknote, Shield, Database, Plane, Globe2,
    Megaphone, ScrollText, ArrowRight, Check, Menu, X, Phone,
    ChevronRight, Image, Globe, AtSign, Building, Archive,
    DoorOpen, Inbox, Briefcase, UserCheck, FileSignature,
    BookText, ShieldAlert, ClipboardList, BookCopy, NotebookPen,
    Wallet, Stamp, FileBadge, ReceiptText, Handshake,
    CreditCard, Copyright, Lock, Award, BadgeCheck, FileCheck2,
    FilePlus2, Ticket, Share2, BadgeDollarSign, SearchCheck,
    MailPlus, PenTool, Gavel, Radio, BookOpen,
} from "lucide-react";
import Header3 from '@/components/ui/header-3';
import CTAFooter from '@/components/ui/cta-footer';
import ScrollMeter from '@/components/ui/scroll-meter';

/* ══════════════════════════════════════════════════════════════
   SCROLL REVEAL HOOK
══════════════════════════════════════════════════════════════ */
function useScrollReveal() {
  const containerRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("reveal-active");
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
    );

    const elements = containerRef.current?.querySelectorAll(".reveal-on-scroll");
    elements?.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  return containerRef;
}

/* ══════════════════════════════════════════════════════════════
   SERVICE CATALOGUE
══════════════════════════════════════════════════════════════ */
const CATEGORIES = [
    {
        id: "branding",
        title: "Branding",
        icon: Palette,
        color: "#34325d",
        bg: "light",
        overview:
            "First impressions are permanent. DAS Formation's branding studio builds the visual identity systems that position your business as a credible, professional, and memorable commercial entity — from the mark on your letterhead to the homepage your clients land on.",
        services: [
            {
                icon: Image,
                title: "Professional Logo Design",
                description:
                    "Your logo is the cornerstone of every brand interaction. Our creative directors produce bespoke wordmark and lettermark concepts grounded in your industry, audience, and competitive context — not recycled templates. Every engagement includes three distinct initial concepts, unlimited revision rounds, and delivery in every format your business will ever need: vector source files (AI, EPS, SVG), high-resolution exports (PNG, JPEG), dark and light variants, and a favicon. The final deliverable is a logo system, not just a single graphic.",
                includes: ["3 initial concepts", "Unlimited revisions", "AI · SVG · PNG · PDF exports", "Dark, light & favicon variants"],
            },
            {
                icon: FileText,
                title: "Letterhead Templates",
                description:
                    "A professionally designed letterhead signals that your business operates with the same rigour in its correspondence as in its operations. We design print-ready and digital letterhead templates aligned to your brand identity — properly formatted for Nigerian business correspondence, inclusive of company registration number, registered address, and statutory notices where applicable. Delivered in Microsoft Word, Google Docs, and PDF format for immediate use.",
                includes: ["Print-ready CMYK PDF", "Editable Word & Google Docs", "CAC-compliant formatting", "Matching envelope design"],
            },
            {
                icon: BookOpen,
                title: "Business Development Publication",
                description:
                    "A professionally designed company profile brochure is your most effective leave-behind in a boardroom, tender submission, or investor meeting. DAS Formation produces multi-page business development publications — typically 8–16 pages — covering your company history, service offering, leadership profiles, client testimonials, and contact information. Every publication is print-ready at 300 dpi and optimised for digital distribution at a compressed file size suitable for email.",
                includes: ["8–16 page layout", "Print-ready CMYK · Digital RGB", "PowerPoint editable master", "Matching letterhead & card"],
            },
            {
                icon: CreditCard,
                title: "Business Card Layout",
                description:
                    "A well-designed business card remains one of the highest-ROI brand touchpoints in Nigerian professional culture. We design double-sided business cards aligned precisely to your brand system — correctly formatted for standard print sizes (85×55mm), with bleeds and crop marks included. You receive print-ready CMYK PDFs suitable for any commercial printer in Nigeria, alongside a digital version optimised for virtual business card platforms.",
                includes: ["Front & back design", "Print-ready CMYK PDF", "Standard Nigerian & international sizes", "Digital card format"],
            },
            {
                icon: Globe,
                title: "Custom Corporate Website Design",
                description:
                    "Your website is your most persuasive commercial instrument and often the first point of due diligence for a prospective client, investor, or partner. DAS Formation designs and develops up to 8 custom, mobile-first website pages — built to load in under 2 seconds on Nigerian mobile networks. Our websites are conversion-oriented: every page is structured to move visitors from curiosity to contact. We handle design, development, copywriting guidance, content upload, and go-live. You receive the keys to a live, professional site.",
                includes: ["Up to 8 custom pages", "Mobile-first responsive", "Contact form & WhatsApp widget", "12 months hosting included"],
            },
            {
                icon: Globe2,
                title: "Domain Name Registration",
                description:
                    "A professional domain name — ideally yourcompany.com.ng or yourcompany.ng — is a prerequisite for credible digital presence. DAS Formation registers your preferred domain across .com.ng, .ng, .com, and other extensions, and manages DNS configuration, SSL certificate issuance, and annual renewal on your behalf. We advise on domain strategy (which extensions to protect) and handle the technical setup so your domain resolves correctly from day one.",
                includes: [".com.ng · .ng · .com extensions", "DNS configuration", "SSL certificate (HTTPS)", "Annual renewal management"],
            },
            {
                icon: AtSign,
                title: "Professional Business Email Configuration",
                description:
                    "Sending business correspondence from a Gmail or Yahoo address communicates the wrong things about your enterprise. DAS Formation configures professional business email accounts on Google Workspace (info@yourcompany.ng, ceo@yourcompany.ng, etc.) or Microsoft 365, depending on your preference. The setup includes domain verification, MX record configuration, spam filtering, email signature templates, and a brief staff training session on professional email management. Your team is email-ready within 24 hours of domain confirmation.",
                includes: ["Google Workspace or Microsoft 365", "Custom email addresses (info@, ceo@, etc.)", "Spam filtering & security config", "Email signature templates"],
            },
        ],
    },
    {
        id: "address",
        title: "Address",
        icon: MapPin,
        color: "#34325d",
        bg: "light",
        overview:
            "A professional business address is a legal necessity and a commercial signal. DAS Formation's pan-Nigeria address network gives your company a prestigious registered office in Lagos, Abuja, or Port Harcourt — keeping your home address off public CAC records while ensuring every piece of mail reaches you the same day it arrives.",
        services: [
            {
                icon: Building,
                title: "Virtual Office",
                description:
                    "A DAS Formation Virtual Office package gives your business a fully-serviced professional address in a prime location without the overhead of a physical lease. Your company's address appears on your CAC certificate, bank account documents, website, and business cards — indistinguishable from a company with a full tenancy. Included in the package are mail handling, a dedicated phone line for call answering during business hours, and access to meeting rooms when you need to host clients in person.",
                includes: ["Prime city address", "Mail handling & scanning", "Dedicated phone line", "Meeting room access"],
            },
            {
                icon: MapPin,
                title: "Registered Business Address",
                description:
                    "The Companies and Allied Matters Act 2020 requires every registered company to maintain a physical registered office address to which statutory correspondence can be delivered. DAS Formation's registered address service satisfies this requirement with a credible, professionally maintained address at Ikoyi (Lagos), Maitama (Abuja), or GRA Phase 2 (Port Harcourt). The address is used on your CAC registration, annual returns, and all regulatory correspondence — and all mail received is scanned and forwarded to you within the agreed SLA.",
                includes: ["CAMA 2020 compliant", "3 prime city locations", "CAC certificate use", "Mail scan within 2–3 hours"],
            },
            {
                icon: Inbox,
                title: "Digital Mailroom Service",
                description:
                    "Formation's digital mailroom transforms how your business receives and manages physical correspondence. Every item of mail arriving at your registered address is opened, scanned at high resolution, categorised by type (CAC/regulatory, banking, legal, general), and uploaded to your secure DAS Formation document portal — accessible from anywhere. You are notified by WhatsApp and email the moment each item is processed, with a summary PDF of the day's mail delivered each evening. Original items are retained for 60 days before secure destruction or forwarding, per your instructions.",
                includes: ["Same-day scanning & upload", "Categorised by mail type", "WhatsApp & email notification", "60-day original retention"],
            },
            {
                icon: DoorOpen,
                title: "Meeting Room",
                description:
                    "All DAS Formation address clients have access to professionally equipped meeting rooms at our Lagos, Abuja, and Port Harcourt offices — bookable by the hour via our client portal. Each room is configured for client meetings, board presentations, or interviews: equipped with a display screen, high-speed WiFi, stationery, and refreshment service on request. Our front-of-house team greets your guests and manages visitor sign-in, ensuring a professional first impression that matches the quality of your brand.",
                includes: ["Bookable by the hour", "Display screen & WiFi", "Front-of-house reception", "Available at all 3 offices"],
            },
            {
                icon: Archive,
                title: "Mail Handling",
                description:
                    "Mail handling at DAS Formation goes beyond scanning. Our team sorts, logs, and prioritises every item received — distinguishing between urgent regulatory correspondence (CAC notices, court documents, FIRS letters) and routine business mail. Time-sensitive items are flagged immediately via WhatsApp with a photo of the envelope before opening, allowing you to instruct us on priority. Physical mail is forwarded to your chosen address on your preferred schedule — monthly, quarterly, or on demand — using tracked courier delivery.",
                includes: ["Priority classification", "Pre-open envelope alert for urgent items", "Tracked courier forwarding", "Full mail log provided monthly"],
            },
            {
                icon: Briefcase,
                title: "Coworking Spaces",
                description:
                    "Formation's coworking desks provide a productive, professional working environment for founders, remote workers, and growing teams who need a consistent work base without a long-term lease. Available at our Lagos (Ikoyi) and Abuja (Maitama) locations, DAS Formation coworking members benefit from high-speed internet, printing facilities, locker storage, meeting room credits, and access to the DAS Formation community of entrepreneurs and professionals. Day passes, weekly rates, and monthly memberships are all available.",
                includes: ["Day pass · weekly · monthly memberships", "High-speed internet & printing", "Locker storage", "Meeting room credits included"],
            },
        ],
    },
    {
        id: "hr",
        title: "HR Operations",
        icon: Users,
        color: "#34325d",
        bg: "light",
        overview:
            "Sound HR infrastructure is not a luxury reserved for large organisations. DAS Formation gives newly incorporated and growing Nigerian businesses the operational HR tools — templates, systems, and outsourced services — to operate compliantly and professionally from day one.",
        services: [
            {
                icon: Phone,
                title: "Call Answering Services",
                description:
                    "Every missed call is a missed opportunity. DAS Formation's professional call answering service assigns your business a dedicated Nigerian landline or mobile number, answered by a trained virtual receptionist during business hours (Monday–Friday, 8am–6pm WAT) with your company name and a briefing script you approve. Calls are taken, messages logged, and summaries delivered to you by WhatsApp within 5 minutes of each call. Overflow calls outside business hours are directed to a professional voicemail-to-email service.",
                includes: ["Dedicated Nigerian phone number", "Answered in your company name", "Message summary by WhatsApp", "Voicemail-to-email outside hours"],
            },
            {
                icon: UserCheck,
                title: "Virtual Personal Assistant",
                description:
                    "A DAS Formation Virtual PA provides executive-level administrative support without the overhead of a full-time employee. Your dedicated VA handles diary management, email triage and drafting, travel and accommodation coordination, document preparation, and routine follow-up correspondence on your behalf. Engagements are available from 10 hours per month and scale up to full-time virtual support depending on your needs. All DAS Formation VAs are Nigeria-based, university-educated professionals with corporate administration backgrounds.",
                includes: ["Diary & email management", "Document preparation", "Travel coordination", "From 10 hrs/month · scalable"],
            },
            {
                icon: FileSignature,
                title: "Standardised Employment Contract Template",
                description:
                    "An employment contract is your first line of defence in any employment dispute, and a poorly drafted one exposes your business to significant liability under the Labour Act. DAS Formation provides a customisable, lawyer-reviewed employment contract template structured for Nigerian law — covering remuneration, working hours, probation, confidentiality, intellectual property assignment, termination provisions, and post-employment restrictions. Delivered in an editable Word format with a guidance note explaining each clause.",
                includes: ["Lawyer-reviewed template", "Compliant with Labour Act", "Covers probation, IP, termination", "Editable Word format"],
            },
            {
                icon: BookText,
                title: "Employee Handbooks",
                description:
                    "A well-drafted employee handbook sets expectations, reduces disputes, and demonstrates organisational maturity to investors, auditors, and regulators. DAS Formation's employee handbook template covers leave policy, disciplinary and grievance procedures, anti-harassment policy, health and safety obligations, social media policy, and IT acceptable use — all drafted for the Nigerian regulatory environment. The handbook is delivered as a branded, editable Word document ready to circulate to staff on the first day of employment.",
                includes: ["Leave, discipline & grievance policy", "Anti-harassment & safeguarding", "Health & safety obligations", "Branded editable Word format"],
            },
            {
                icon: ShieldAlert,
                title: "Non-Disclosure Agreement Template",
                description:
                    "Before sharing sensitive business information — with a potential investor, development partner, contractor, or employee — an executed NDA provides enforceable legal protection. DAS Formation provides a bilateral and unilateral NDA template reviewed for enforceability under Nigerian law, covering definition of confidential information, permitted disclosures, exclusions, duration, and remedies. Available as a standalone document or integrated into a suite of standard commercial agreements.",
                includes: ["Bilateral & unilateral versions", "Enforceable under Nigerian law", "Customisable definition of confidential information", "Delivered in Word & PDF"],
            },
            {
                icon: ClipboardList,
                title: "Staff Code of Conduct Templates",
                description:
                    "A clear, written code of conduct is the foundation of a disciplined, professionally managed workplace. DAS Formation's staff code of conduct template is tailored to Nigerian Labour Law and covers expectations around punctuality, professional conduct, conflict of interest, gift and anti-bribery policy, dress code, and the consequences of misconduct. The template is sector-aware — with variations for financial services, healthcare, hospitality, and general commercial — and is designed for immediate adaptation and use.",
                includes: ["Tailored to Nigerian Labour Law", "Sector-specific variations", "Covers anti-bribery & conflict of interest", "Editable Word format"],
            },
        ],
    },
    {
        id: "accounting",
        title: "Accounting",
        icon: Calculator,
        color: "#34325d",
        bg: "light",
        overview:
            "Financial clarity is a strategic advantage. DAS Formation's accounting services give Nigerian SMEs the professional bookkeeping infrastructure they need to make informed decisions, satisfy regulatory obligations, and present clean financials to banks and investors.",
        services: [
            {
                icon: BookCopy,
                title: "Monthly Bookkeeping",
                description:
                    "Accurate, up-to-date financial records are required by CAMA 2020 and expected by every institutional partner your business will engage. DAS Formation's monthly bookkeeping service records every income and expense transaction, reconciles your bank statements, and produces a monthly Profit & Loss statement and Balance Sheet — delivered by the 10th of each following month. Our bookkeepers are ICAN-affiliated and work within an approved accounting software environment (QuickBooks or Sage), giving you real-time access to your own financial data at all times.",
                includes: ["Monthly P&L & Balance Sheet", "Bank reconciliation", "ICAN-affiliated bookkeepers", "QuickBooks or Sage access"],
            },
            {
                icon: NotebookPen,
                title: "Ledger Maintenance",
                description:
                    "Your general ledger is the master record of every financial transaction your company has ever processed — and a poorly maintained one can derail an audit, a bank application, or a funding round. DAS Formation maintains your ledger in compliance with International Financial Reporting Standards (IFRS) as applicable to Nigerian SMEs, ensuring that every account, journal entry, and adjustment is correctly coded, reconciled, and retained for the seven-year statutory period required by Nigerian tax law.",
                includes: ["IFRS-compliant entries", "Full journal & adjustment records", "7-year statutory retention", "Audit-ready format"],
            },
            {
                icon: Wallet,
                title: "Payroll & Statutory Deduction",
                description:
                    "Nigerian payroll compliance involves multiple simultaneous obligations: PAYE deductions remitted to the State Internal Revenue Service, Pension contributions remitted to approved PFAs, NHF contributions, and NSITF levies — all with their own schedules and penalties for late payment. DAS Formation's payroll service processes your monthly payroll, calculates all statutory deductions, generates payslips, and remits contributions to the relevant agencies on your behalf — with payment confirmation receipts filed in your DAS Formation document vault.",
                includes: ["PAYE · Pension · NHF · NSITF", "Monthly payslips for all staff", "Remittance to relevant agencies", "Confirmation receipts retained"],
            },
        ],
    },
    {
        id: "secretarial",
        title: "Corporate Secretarial",
        icon: FileText,
        color: "#34325d",
        bg: "light",
        overview:
            "Post-incorporation, your company's statutory maintenance obligations begin. DAS Formation's corporate secretarial services ensure that every change in your company's structure is properly documented, filed with the CAC, and reflected in your statutory registers.",
        services: [
            {
                icon: FileBadge,
                title: "Corporate Structure Alteration",
                description:
                    "The structure of a Nigerian limited company — its authorised share capital, classes of shares, director composition, registered address, company name, or MEMART provisions — can only be altered through a formal CAC filing process. DAS Formation handles every category of corporate alteration: increase in share capital, change of company name, amendment of Articles of Association, change of registered address, director appointments and resignations, and share transfers between members. Each alteration is supported by the relevant board or shareholder resolution, the correct CAC form, and an updated statutory register entry.",
                includes: ["Share capital alterations", "Name & address changes", "Director appointments & resignations", "MEMART amendments"],
            },
            {
                icon: Stamp,
                title: "Corporate Seal",
                description:
                    "While the Companies and Allied Matters Act 2020 made the common seal optional for private limited companies, many Nigerian banks, government agencies, and institutional partners continue to require its use on executed documents. DAS Formation supplies a custom-engraved corporate seal bearing your company name and RC number, compliant with CAC requirements. The seal is produced by a certified Nigerian manufacturer and delivered within 5–7 working days of order confirmation, accompanied by a seal register for logging every use.",
                includes: ["Custom-engraved with company name & RC number", "CAC-compliant specification", "5–7 working day delivery", "Seal use register included"],
            },
        ],
    },
    {
        id: "tax",
        title: "Tax Advisory & Regularization",
        icon: ReceiptText,
        color: "#34325d",
        bg: "light",
        overview:
            "Tax compliance in Nigeria is multi-jurisdictional and operationally demanding. DAS Formation's tax advisory service ensures your business meets its obligations to the FIRS and state revenue authorities — and obtains the clearance certificates that unlock banking, procurement, and contract opportunities.",
        services: [
            {
                icon: FileCheck2,
                title: "Tax Clearance Certificate Processing",
                description:
                    "A Tax Clearance Certificate (TCC) is required for virtually every significant commercial activity in Nigeria — from opening a corporate bank account and tendering for government contracts to renewing professional licences and applying for immigration permits. DAS Formation manages the full TCC application process: verifying your FIRS TIN status, ensuring three years of tax returns are filed and assessments settled, preparing the TCC application, liaising with your FIRS Tax Office, and following up until the certificate is issued. For companies with outstanding liabilities, we advise on regularisation options before applying.",
                includes: ["FIRS TIN verification", "3-year tax return compliance check", "Outstanding liability regularisation advice", "TCC application & follow-up"],
            },
        ],
    },
    {
        id: "banking",
        title: "Corporate Banking Integration",
        icon: Banknote,
        color: "#34325d",
        bg: "light",
        overview:
            "Opening a corporate bank account is a critical step in activating a newly registered business — and one that many founders find unexpectedly complex. DAS Formation bridges the gap between your CAC registration and a fully operational corporate banking relationship.",
        services: [
            {
                icon: Handshake,
                title: "Banking Integration & Onboarding",
                description:
                    "Nigerian banks require an extensive document pack to open a corporate current account — including a certified copy of your CAC Certificate of Incorporation, MEMART, Form CAC 1.1 (or BN 1), board resolution, director and shareholder KYC documents, utility bills, and a Tax Identification Number. DAS Formation prepares and certifies every document your chosen bank requires, accompanies your account opening application with a professional covering letter, and liaises with the bank's account opening team to reduce delays. We work with all major Nigerian commercial and digital banks.",
                includes: ["Full document preparation & certification", "Bank-specific account opening pack", "Professional covering letter", "Liaison with bank's opening team"],
            },
            {
                icon: BadgeDollarSign,
                title: "Consent-Driven Banking Referrals",
                description:
                    "With your explicit consent, DAS Formation can introduce your company to relationship managers at selected Nigerian and pan-African banking institutions who specialise in serving new businesses, SMEs, and sector-specific enterprises. These referrals are relationship-led — not cold introductions — and are matched to your business type, transaction volumes, and banking needs. Referred clients typically experience shorter account opening timelines and access to preferential product terms unavailable through standard walk-in channels.",
                includes: ["Consent-based process — never automatic", "Matched to your business profile", "Introductions to relationship managers", "Access to preferential SME terms"],
            },
        ],
    },
    {
        id: "ip",
        title: "Intellectual Property Protection",
        icon: Copyright,
        color: "#34325d",
        bg: "light",
        overview:
            "Your brand name, logo, product designs, and innovations are among your company's most valuable assets. DAS Formation assists Nigerian businesses in formalising their intellectual property rights — protecting what makes your business distinctive from competitors and imitators.",
        services: [
            {
                icon: Award,
                title: "Trademarks & Patents",
                description:
                    "Trademark registration with Nigeria's Trademarks, Patents and Designs Registry gives your brand name, logo, and tagline enforceable legal protection — preventing competitors from trading on the goodwill you have built. DAS Formation handles the full trademark application process: conducting a comprehensive search of the Registry's database to assess registrability, preparing and filing the TM-50 application in the correct classes, paying the prescribed fees, and monitoring the application through examination, advertisement in the Trade Marks Journal, and certificate issuance. For patent applications covering new inventions and innovations, DAS Formation works with qualified patent attorneys to draft and file complete specifications meeting the Patents and Designs Act requirements.",
                includes: ["Trademark registrability search", "TM-50 application filing", "Journal monitoring & opposition management", "Patent drafting & filing support"],
            },
        ],
    },
    {
        id: "data",
        title: "Data Protection & Governance",
        icon: Lock,
        color: "#34325d",
        bg: "light",
        overview:
            "The Nigeria Data Protection Act 2023 (NDPA) places binding obligations on every organisation that processes personal data. Compliance is not optional — penalties for breach can reach ₦10 million or 2% of annual gross revenue, whichever is higher.",
        services: [
            {
                icon: ShieldAlert,
                title: "NDPA Compliance Assistance",
                description:
                    "Formation's data protection compliance service guides Nigerian businesses through the practical requirements of the Nigeria Data Protection Act 2023 and its implementing regulations. Our engagement begins with a data mapping exercise — identifying every category of personal data your organisation collects, the lawful basis for processing, and the systems in which it is held. We then produce a bespoke Data Protection Policy, a Privacy Notice for your website and client-facing documents, a Records of Processing Activities (ROPA) document, and a template Data Subject Request procedure. For organisations required to appoint a Data Protection Officer (DPO), DAS Formation provides a fractional DPO service on a retainer basis, including annual NDPC registration.",
                includes: ["Data mapping & ROPA", "Data Protection Policy & Privacy Notice", "Data Subject Request procedure", "Fractional DPO service (retainer)"],
            },
        ],
    },
    {
        id: "export",
        title: "Export Licence",
        icon: Plane,
        color: "#34325d",
        bg: "light",
        overview:
            "Nigeria's export regulatory framework involves multiple agencies — the NEPC, NAFDAC, SON, and sector-specific bodies. DAS Formation guides exporters through the licensing and certification process, ensuring their products reach international markets without regulatory obstacles.",
        services: [
            {
                icon: FileBadge,
                title: "NEPC Registration",
                description:
                    "Every Nigerian exporter is required to register with the Nigerian Export Promotion Council (NEPC) before exporting goods or services. NEPC registration gives your company access to export incentives, market information, and the Certificate of Origin required by many international buyers. DAS Formation completes your NEPC registration — including company profiling, product classification, and documentation — and obtains your exporter number. We also advise on the Export Expansion Grant (EEG) programme and other incentives available to registered NEPC exporters.",
                includes: ["NEPC exporter registration", "Product classification advice", "Certificate of Origin access", "Export Expansion Grant (EEG) advisory"],
            },
            {
                icon: BadgeCheck,
                title: "Exporter Certificate",
                description:
                    "Certain export transactions require a product-specific exporter certificate in addition to NEPC registration — particularly for agricultural products, processed foods, minerals, and manufactured goods. DAS Formation identifies the certificates required for your product category (e.g. phytosanitary certificate, certificate of conformity, quality certification) and manages the application process with the relevant issuing authority. We maintain a network of accredited inspection bodies and can coordinate pre-export inspection where required by the destination country.",
                includes: ["Product-specific certificate identification", "Application to relevant issuing authority", "Pre-export inspection coordination", "Full documentation for customs"],
            },
            {
                icon: ShieldAlert,
                title: "NAFDAC Advisory Support",
                description:
                    "Food, drugs, cosmetics, medical devices, and packaged water intended for export are subject to NAFDAC registration and product listing requirements separate from the domestic market process. DAS Formation provides advisory support for NAFDAC export compliance — including product registration status verification, NAFDAC Certificate of Export application, product labelling compliance review for the target market, and liaison with NAFDAC's Export Unit. We work with exporters at any stage — from first-time applicants to companies managing multi-product portfolios.",
                includes: ["NAFDAC product registration verification", "Certificate of Export application", "Labelling compliance review", "NAFDAC Export Unit liaison"],
            },
        ],
    },
    {
        id: "free-trade",
        title: "Free Trade Enterprise",
        icon: Globe2,
        color: "#34325d",
        bg: "light",
        overview:
            "Nigeria's Free Trade Zones offer significant fiscal incentives for qualifying enterprises — including full tax holidays, import duty exemptions, and unrestricted profit repatriation. DAS Formation guides businesses through every stage of the FTZ application and operational licensing process.",
        services: [
            {
                icon: SearchCheck,
                title: "Eligibility Assessment",
                description:
                    "Not every business model is suited to a Free Trade Zone, and the choice of zone — Lekki, Onne, Calabar, Kano, or others — has significant implications for logistics, sector fit, and incentive availability. DAS Formation conducts a structured eligibility assessment: reviewing your industry classification against NEPZA-approved activities, analysing your projected export revenue and employment footprint against FTZ thresholds, and advising on which zone best aligns with your supply chain and market access objectives. The assessment output is a written recommendation report with a clear recommended path forward.",
                includes: ["NEPZA-approved activity verification", "Zone-by-zone comparison", "Employment & revenue threshold analysis", "Written recommendation report"],
            },
            {
                icon: FilePlus2,
                title: "Documentation Support",
                description:
                    "A Free Trade Zone application requires an extensive document pack — company registration documents, audited financial statements, a detailed business plan (including employment projections, investment figures, and export revenue forecasts), environmental impact data, and site plan documentation depending on the zone. DAS Formation prepares and assembles every component of the application package, working with your team to ensure the business plan meets NEPZA's investment and employment thresholds and is presented in the required format.",
                includes: ["Full document pack preparation", "Business plan drafting to NEPZA standards", "Financial statement compilation", "Site plan & environmental data coordination"],
            },
            {
                icon: Ticket,
                title: "Permit Application",
                description:
                    "Operating in a Free Trade Zone requires a NEPZA operating licence — distinct from your standard CAC registration — and in some zones, a zone-specific enterprise licence issued by the Zone Management Company. DAS Formation submits your NEPZA operating licence application, manages correspondence with the NEPZA licensing unit, responds to requests for additional information, and follows up through to licence issuance. For zones managed by private Zone Management Companies, we coordinate directly with the ZMC to ensure your enterprise licence is processed in parallel.",
                includes: ["NEPZA operating licence application", "Zone Management Company coordination", "Requests for information management", "Follow-up through to issuance"],
            },
            {
                icon: FileCheck2,
                title: "Trade License",
                description:
                    "Certain products and trading activities in Nigeria require a specific trade licence from a sector regulator — separate from general business registration. DAS Formation identifies the applicable trade licences for your business activity, prepares the licence application, assembles supporting documentation, and manages submission and follow-up with the relevant licensing authority. Where licences require periodic renewal, DAS Formation can be retained to manage renewal on your behalf, with advance reminders at 90, 60, and 30 days before expiry.",
                includes: ["Trade licence identification by business type", "Application preparation & submission", "Regulator liaison & follow-up", "Renewal management service"],
            },
        ],
    },
    {
        id: "digital-marketing",
        title: "Digital Marketing",
        icon: Megaphone,
        color: "#34325d",
        bg: "light",
        overview:
            "A registered company without a digital presence is invisible to the modern Nigerian consumer. DAS Formation's digital marketing services build the online visibility that turns your legal entity into a commercially active, lead-generating business.",
        services: [
            {
                icon: Share2,
                title: "Social Media Marketing",
                description:
                    "For most Nigerian businesses, social media is the primary customer acquisition channel — but an inconsistent or unprofessional social presence causes more harm than no presence at all. DAS Formation's social media management service creates, schedules, and publishes branded content across your chosen platforms (LinkedIn, Instagram, X/Twitter, and Facebook) on a consistent editorial calendar, aligned to your business objectives. Every post is on-brand, professionally written, and designed to build audience trust and engagement over time.",
                includes: ["LinkedIn, Instagram, X & Facebook", "Monthly editorial calendar", "Branded graphic design per post", "Engagement monitoring & reporting"],
            },
            {
                icon: BadgeDollarSign,
                title: "Paid Advertising",
                description:
                    "When organic growth is insufficient for your timeline, paid digital advertising delivers immediate reach to precisely defined audiences. DAS Formation plans, launches, and manages paid advertising campaigns on Meta (Facebook & Instagram Ads), LinkedIn Ads, and Google Display Network — including audience definition, creative production, A/B testing, budget pacing, and weekly performance reporting. All campaigns are managed with a focus on cost-per-lead and return on advertising spend, not vanity metrics.",
                includes: ["Meta · LinkedIn · Google Display", "Audience targeting & creative", "A/B testing", "Weekly ROAS & CPL reporting"],
            },
            {
                icon: SearchCheck,
                title: "Search Engine Marketing (SEM)",
                description:
                    "Google search advertising places your business at the top of results for the specific queries your potential clients are typing right now. DAS Formation's SEM service covers keyword research (identifying high-intent queries in your sector), campaign structure, ad copywriting, bid management, quality score optimisation, and monthly performance analysis. We focus spend on keywords with demonstrable commercial intent — not broad awareness terms — to ensure every Naira of your budget is working toward customer acquisition.",
                includes: ["Keyword research & competitor analysis", "Campaign structure & ad copywriting", "Bid management & quality score", "Monthly performance report"],
            },
            {
                icon: PenTool,
                title: "Search Engine Optimisation (SEO)",
                description:
                    "SEO is the most cost-efficient long-term source of qualified inbound traffic for a Nigerian business. DAS Formation's SEO service covers on-page optimisation (meta tags, heading structure, internal linking, page speed), technical SEO (crawlability, schema markup, Core Web Vitals), and content strategy — identifying the search queries your target clients use and producing the content that earns top rankings. Results build over 3–6 months, after which organic traffic continues without recurring ad spend.",
                includes: ["On-page & technical SEO audit", "Keyword strategy & content plan", "Schema markup & Core Web Vitals", "Monthly ranking & traffic report"],
            },
            {
                icon: MailPlus,
                title: "Email Marketing",
                description:
                    "Email remains the highest-ROI digital marketing channel globally — and Nigerian B2B audiences respond particularly well to well-crafted, informative email communications. DAS Formation designs and deploys email marketing campaigns on your behalf: building and segmenting your list, designing branded email templates, writing campaign copy, scheduling sends for optimal open rates, and reporting on open rates, click-through rates, and conversions. We manage your email platform (Mailchimp, Klaviyo, or HubSpot) and ensure compliance with the NDPA's requirements for consent-based email marketing.",
                includes: ["List building & segmentation", "Branded template design", "Campaign copywriting", "Open rate, CTR & conversion reporting"],
            },
            {
                icon: BookOpen,
                title: "Content Marketing",
                description:
                    "Content marketing positions your business as the authoritative voice in your industry — attracting potential clients through genuinely useful information rather than interruptive advertising. DAS Formation develops a content strategy grounded in your audience's questions, produces SEO-optimised blog articles, LinkedIn thought-leadership posts, case studies, and white papers on your behalf, and distributes each piece across the appropriate channels. Over time, a consistent content programme builds domain authority, organic search rankings, and a reputation that precedes every sales conversation.",
                includes: ["Content strategy & editorial calendar", "SEO-optimised blog articles", "LinkedIn thought-leadership", "Case studies & white papers"],
            },
        ],
    },
    {
        id: "compliance",
        title: "Compliance, License & Regulatory",
        icon: Gavel,
        color: "#34325d",
        bg: "light",
        overview:
            "Sector-specific regulatory licences are a prerequisite for operating legally in many Nigerian industries. DAS Formation manages the application and renewal of specialist licences with PENCOM, NUPRC, and other regulatory bodies, ensuring your business meets its legal obligations before beginning operations.",
        services: [
            {
                icon: ScrollText,
                title: "PENCOM License",
                description:
                    "Any Nigerian company wishing to administer a pension fund, act as a Pension Fund Custodian, or operate as a Pension Fund Administrator (PFA) must obtain a licence from the National Pension Commission (PENCOM). The PENCOM licensing process is rigorous — involving minimum capital verification, fit and proper assessments of directors and key staff, operational policy submission, and a detailed business plan review. DAS Formation advises on PENCOM licensing requirements, assists with document preparation for the application, and coordinates submissions and follow-up with the PENCOM licensing division. We also support existing PFAs with annual compliance returns and regulatory change management.",
                includes: ["PENCOM licence application support", "Fit and proper director assessment prep", "Minimum capital verification", "Annual compliance returns"],
            },
            {
                icon: Radio,
                title: "NUPRC Permit",
                description:
                    "The Nigerian Upstream Petroleum Regulatory Commission (NUPRC) regulates all upstream petroleum operations — including oil exploration, prospecting, mining leases, and associated contractor activities. Companies seeking to operate in the upstream oil and gas sector require an NUPRC permit appropriate to their activity: an Oil Prospecting Licence (OPL), Oil Mining Lease (OML), or a relevant technical service or contractor accreditation. DAS Formation works with specialist upstream regulatory counsel to support your NUPRC permit application — from initial eligibility assessment and document preparation through to submission and follow-up with the Commission's licensing directorate.",
                includes: ["OPL / OML / contractor permit support", "Eligibility & document assessment", "Specialist upstream counsel coordination", "Submission & directorate liaison"],
            },
        ],
    },
];

/* ══════════════════════════════════════════════════════════════
   COMPONENTS
══════════════════════════════════════════════════════════════ */

function ServiceCard({ service, color, index }) {
    const Icon = service.icon;
    return (
        <div 
            style={{ transitionDelay: `${(index % 3) * 75}ms` }}
            className="reveal-on-scroll group rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 sm:p-7 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:shadow-[#0A1F1C]/8"
        >
            <div className="flex flex-col sm:flex-row items-start gap-4">
                <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors duration-200"
                    style={{ background: color + "12" }}
                >
                    <Icon size={20} style={{ color }} />
                </span>
                <div className="min-w-0 flex-1">
                    <h4 className="font-serif text-base sm:text-lg font-semibold text-[#0A1F1C] leading-snug">{service.title}</h4>
                    <p className="mt-2 text-xs sm:text-[14px] leading-relaxed text-[#0A1F1C]/65">{service.description}</p>
                    {service.includes && (
                        <ul className="mt-4 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {service.includes.map((inc) => (
                                <li key={inc} className="flex items-center gap-2 text-[12px] text-[#0A1F1C]/55">
                                    <Check size={12} strokeWidth={2.5} style={{ color, flexShrink: 0 }} />
                                    <span>{inc}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                    <a
                        href="#"
                        className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold transition-colors"
                        style={{ color }}
                    >
                        Get started <ArrowRight size={13} />
                    </a>
                </div>
            </div>
        </div>
    );
}

function CategorySection({ cat, index }) {
    const Icon = cat.icon;
    const isDark = cat.bg === "dark";
    const sectionRef = useRef(null);

    return (
        <section
            id={cat.id}
            ref={sectionRef}
            className="bg-white scroll-mt-24 sm:scroll-mt-12"
        >
            <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12 sm:py-16 lg:px-8 lg:py-20">
                {/* Category header */}
                <div className="reveal-on-scroll mb-8 sm:mb-10">
                    <div className="mb-4 flex items-center gap-3">
                        <span
                            className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-2xl"
                            style={{ background: cat.color + "20" }}
                        >
                            <Icon size={22} style={{ color: cat.color }} />
                        </span>
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: cat.color + "99" }}>
                                {String(index + 1).padStart(2, "0")} / {String(CATEGORIES.length).padStart(2, "0")}
                            </p>
                            <h2
                                className="font-serif text-2xl font-semibold leading-tight sm:text-3xl"
                                style={{ color: isDark ? "#ffffff" : "#0A1F1C" }}
                            >
                                {cat.title}
                            </h2>
                        </div>
                    </div>
                    <div className="ml-0 max-w-2xl border-l-4 pl-4" style={{ borderColor: cat.color }}>
                        <p
                            className="text-xs sm:text-[15px] leading-relaxed"
                            style={{ color: isDark ? "rgba(255,255,255,0.60)" : "rgba(10,31,28,0.65)" }}
                        >
                            {cat.overview}
                        </p>
                    </div>
                </div>

                {/* Service cards */}
                <div className="space-y-4">
                    {cat.services.map((service, sIdx) => (
                        <ServiceCard key={service.title} service={service} color={cat.color} isDark={isDark} index={sIdx} />
                    ))}
                </div>
            </div>

            {/* Divider */}
            <div
                className="h-px"
                style={{
                    background: isDark
                        ? "linear-gradient(to right, transparent, rgba(255,255,255,0.08), transparent)"
                        : "linear-gradient(to right, transparent, rgba(10,31,28,0.08), transparent)",
                }}
            />
        </section>
    );
}

/* ══════════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════════ */
export default function FullServicesPage() {
    const [activeId, setActiveId] = useState("branding");
    const scrollRef = useScrollReveal();

    // Observe which section is in view
    useEffect(() => {
        const observers = [];
        CATEGORIES.forEach((cat) => {
            const el = document.getElementById(cat.id);
            if (!el) return;
            const obs = new IntersectionObserver(
                ([entry]) => { if (entry.isIntersecting) setActiveId(cat.id); },
                { threshold: 0.15 }
            );
            obs.observe(el);
            observers.push(obs);
        });
        return () => observers.forEach((o) => o.disconnect());
    }, []);

    function scrollTo(id) {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    return (
        <>
            <Head title="Services - DAS Formation">
                <link rel="preconnect" href="https://fonts.bunny.net" />
                <link
                    href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
                    rel="stylesheet"
                />
            </Head>

            {/* Scroll Reveal & Custom Styling */}
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&display=swap');
            
                * {
                    font-family: 'Poppins', sans-serif;
                }

                .reveal-on-scroll {
                    opacity: 0;
                    transform: translateY(24px);
                    transition: opacity 0.7s cubic-bezier(0.16, 1, 0.3, 1), transform 0.7s cubic-bezier(0.16, 1, 0.3, 1);
                }

                .reveal-active {
                    opacity: 1;
                    transform: translateY(0);
                }

                .no-scrollbar::-webkit-scrollbar {
                    display: none;
                }
                .no-scrollbar {
                    -ms-overflow-style: none;
                    scrollbar-width: none;
                }
            `}</style>

            <div ref={scrollRef} className="font-sans antialiased pb-10 bg-white min-h-screen">
                <ScrollMeter containerRef={null} />
                <Header3 />

                {/* ── Two-panel layout ── */}
                <div className="flex min-h-screen bg-white">

                    {/* ── LEFT: sticky sidebar (desktop only) ── */}
                    <aside className="sticky top-28 left-4 hidden h-[calc(100vh-8rem)] w-64 shrink-0 overflow-y-auto bg-gray-100 rounded-2xl lg:block xl:w-72 my-6 ml-6">
                        <div className="px-5 py-6">
                            <p className="mb-4 text-[10px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">
                                Services directory
                            </p>
                            <nav className="space-y-0.5">
                                {CATEGORIES.map((cat) => {
                                    const Icon = cat.icon;
                                    const isActive = activeId === cat.id;
                                    return (
                                        <button
                                            key={cat.id}
                                            onClick={() => scrollTo(cat.id)}
                                            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all cursor-pointer"
                                            style={{
                                                background: isActive ? cat.color + "12" : "transparent",
                                            }}
                                        >
                                            <span
                                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                                                style={{ background: isActive ? cat.color + "20" : cat.color + "0f" }}
                                            >
                                                <Icon size={14} style={{ color: cat.color }} />
                                            </span>
                                            <span
                                                className="text-[13px] font-semibold leading-snug"
                                                style={{ color: isActive ? cat.color : "rgba(10,31,28,0.60)" }}
                                            >
                                                {cat.title}
                                            </span>
                                            {isActive && (
                                                <ChevronRight size={13} className="ml-auto shrink-0" style={{ color: cat.color }} />
                                            )}
                                        </button>
                                    );
                                })}
                            </nav>

                            {/* Sidebar CTA */}
                            <div className="mt-8 rounded-2xl border border-[#373461]/20 bg-[#373461]/5 p-4">
                                <p className="text-[13px] font-semibold text-[#0A1F1C]">Not sure where to start?</p>
                                <p className="mt-1 text-[12px] text-[#0A1F1C]/55">Speak with an advisor — free, no commitment.</p>
                                <a href="#" className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-[#373461] hover:text-[#09573F]">
                                    Book a call <ArrowRight size={12} />
                                </a>
                            </div>
                        </div>
                    </aside>

                    {/* ── RIGHT: content ── */}
                    <div className="min-w-0 flex-1 bg-white">

                        {/* Page hero */}
                        <div className="px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
                            <div className="mx-auto max-w-4xl">
                                <div className="reveal-on-scroll flex items-center gap-2 mb-4">
                                    <span className="h-px w-8 bg-[#34325d]/60" />
                                    <span className="text-xs font-semibold uppercase tracking-widest text-[#34325d]">All services</span>
                                </div>
                                <h1 className="reveal-on-scroll font-serif text-3xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.15] tracking-tight text-gray-800">
                                    Everything your business needs to launch, operate, and grow.
                                </h1>
                                <p className="reveal-on-scroll mt-4 sm:mt-5 max-w-2xl text-sm sm:text-[17px] leading-relaxed text-gray-600">
                                    DAS Formation provides 13 categories of corporate service — from CAC registration and virtual addresses to digital marketing and data protection compliance. Every service is handled by qualified professionals, with transparent pricing and no hidden charges.
                                </p>
                                <div className="reveal-on-scroll mt-6 sm:mt-8 flex flex-wrap gap-2 sm:gap-3">
                                    {CATEGORIES.slice(0, 6).map((cat) => {
                                        const Icon = cat.icon;
                                        return (
                                            <button
                                                key={cat.id}
                                                onClick={() => scrollTo(cat.id)}
                                                className="flex items-center gap-2 rounded-full border border-gray-700 bg-gray-800 px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-[13px] font-medium text-white/90 transition-all hover:bg-gray-700 cursor-pointer"
                                            >
                                                <Icon size={13} style={{ color: "#FFFFFF" }} />
                                                {cat.title}
                                            </button>
                                        );
                                    })}
                                    <button
                                        onClick={() => scrollTo("compliance")}
                                        className="flex items-center gap-1 rounded-full border border-gray-300 bg-gray-100 px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-[13px] text-gray-700 hover:bg-gray-200 transition-colors cursor-pointer"
                                    >
                                        +{CATEGORIES.length - 6} more
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Mobile horizontal nav */}
                        <div className="sticky top-[64px] z-30 border-y border-[#0A1F1C]/8 bg-white/95 backdrop-blur-md lg:hidden">
                            <div className="flex gap-2 overflow-x-auto px-4 py-3 no-scrollbar">
                                {CATEGORIES.map((cat) => {
                                    const Icon = cat.icon;
                                    const isActive = activeId === cat.id;
                                    return (
                                        <button
                                            key={cat.id}
                                            onClick={() => scrollTo(cat.id)}
                                            className="flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer"
                                            style={{
                                                background: isActive ? cat.color : "#F3F4F6",
                                                color: isActive ? "white" : "rgba(10,31,28,0.65)",
                                            }}
                                        >
                                            <Icon size={13} />
                                            {cat.title}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* All category sections */}
                        {CATEGORIES.map((cat, i) => (
                            <CategorySection key={cat.id} cat={cat} index={i} />
                        ))}
                        
                    </div>
                </div>
            </div>

            <CTAFooter />
        </>
    );
}