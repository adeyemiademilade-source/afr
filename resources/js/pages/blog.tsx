import { Head } from "@inertiajs/react";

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

/**
 * Formation — Blog & Business Guides Page
 * v2: every article & guide opens a full-content modal on click
 */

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
  {
    id: 5,
    category: "branding",
    featured: false,
    title: "Why Your Nigerian Business Needs a Professional Logo (And What to Expect from the Process)",
    excerpt: "In Lagos boardrooms, Abuja procurement meetings, and Port Harcourt trade fairs, your visual identity communicates before you say a word. A well-designed logo signals stability, professionalism, and longevity. A poorly designed one — or none at all — signals the opposite.",
    author: { name: "Emeka Igwe", role: "Director of Brand & Creative", initials: "EI", color: "#373461" },
    date: "2 May 2025", readTime: "7 min read", views: "1,943",
    photo: "https://images.unsplash.com/photo-1626785774573-4b799315345d?auto=format&fit=crop&w=800&q=80",
    tags: ["Logo Design", "Brand Identity", "Branding", "Visual Identity"],
    body: [
      { type: "para", text: "In Nigerian business culture, first impressions carry enormous weight. Your visual identity — the logo on your letterhead, the icon on your WhatsApp profile, the mark on your vehicle livery — communicates something about your business before a single word is exchanged. A well-designed logo signals that your enterprise is serious, stable, and worthy of engagement." },
      { type: "heading", text: "What Makes a Logo 'Professional'?" },
      { type: "para", text: "A professional logo is not merely an aesthetically pleasing image. It is a strategic communication tool that conveys your sector, your values, your target audience, and your positioning relative to competitors — all in a single scalable mark. It works equally well printed at 5mm on a business card and displayed at 5 metres on a building fascia. It reproduces clearly in black and white. It is distinctive enough to be protected as a trademark." },
      { type: "para", text: "The logos you see on the signage of respected Nigerian businesses — banks, law firms, healthcare groups, technology companies — share these characteristics. They were designed with these principles in mind, often by experienced professionals who spent days researching the sector before picking up a pencil." },
      { type: "heading", text: "What the Design Process Actually Looks Like" },
      { type: "list", items: [
        "Brand discovery brief: your designer asks you about your business, your clients, your competitors, and the values you want to convey. This is the most important stage — a logo without a clear brief produces guesswork.",
        "Concept exploration: your designer produces initial sketches and direction options — typically wordmark, lettermark, and symbol directions — before committing to digital execution.",
        "Concept presentation: 3 distinct initial concepts are presented with rationale. You provide feedback and choose a direction to develop.",
        "Refinement: the selected concept is refined through as many revision rounds as needed until you are satisfied.",
        "Delivery: final files are exported in every format you will ever need — AI, EPS, SVG, PDF, PNG, JPEG, across all colour variants.",
      ]},
      { type: "heading", text: "How Much Should a Professional Logo Cost in Nigeria?" },
      { type: "para", text: "This varies enormously. Freelance designers on local platforms charge from ₦20,000 for a logo — though at this price point you should expect template-based work with limited revision rounds and no brand strategy input. A professional studio engagement for a new business should start at ₦80,000–₦150,000 for a complete identity system. Formation's logo design service starts at ₦85,000 and includes three initial concepts, unlimited revisions, and a full brand colour and typography guide." },
      { type: "cta", text: "Formation's creative studio has designed brand identities for over 200 Nigerian businesses. Contact us to discuss your logo project." },
    ],
  },
  {
    id: 6,
    category: "compliance",
    featured: false,
    title: "Annual Returns in Nigeria: What They Are, When to File, and What Happens If You Don't",
    excerpt: "Annual returns are the statutory obligation that most Nigerian companies quietly ignore — until a late-filing penalty arrives or a bank account is blocked. Every Private Limited Company registered with the CAC must file annual returns within 42 days of its Annual General Meeting.",
    author: { name: "Aisha Musa", role: "Compliance Officer", initials: "AM", color: "#373461" },
    date: "18 April 2025", readTime: "6 min read", views: "3,671",
    photo: "https://images.unsplash.com/photo-1568992688065-536aad8a12f6?auto=format&fit=crop&w=800&q=80",
    tags: ["Annual Returns", "CAC", "Compliance", "CAMA 2020"],
    body: [
      { type: "para", text: "Annual returns are not optional. Under CAMA 2020, every company registered with the Corporate Affairs Commission must file annual returns — a statutory submission confirming your company's current details and that it remains an active, compliant entity. Failure to file attracts penalties that compound over time and can result in the CAC striking your company off the register." },
      { type: "heading", text: "What Are Annual Returns?" },
      { type: "para", text: "Annual returns are a statutory filing made to the CAC each year. They include details of your company's directors, shareholders, registered office address, and share capital. They confirm that your MEMART remains unchanged or disclose any amendments. They are not the same as your company's financial accounts or tax returns — those are separate obligations." },
      { type: "heading", text: "When Must Annual Returns Be Filed?" },
      { type: "para", text: "Under CAMA 2020, a company must file its annual returns within 42 days of holding its Annual General Meeting (AGM). Most companies hold their AGM within 6 months of their financial year end. In practice, this means most companies have an annual returns deadline in the second half of the year, though the exact date depends on your financial year and when your AGM is held." },
      { type: "heading", text: "What Are the Penalties for Late Filing?" },
      { type: "list", items: [
        "₦3,000 per month for each month the returns are late for a private company",
        "Additional penalties for companies that have not filed for multiple years",
        "Potential striking off the CAC register for persistent non-compliance",
        "Banks may freeze or decline to maintain accounts for companies with unresolved CAC compliance issues",
        "Government agencies may reject tenders from companies with outstanding CAC filings",
      ]},
      { type: "heading", text: "How to File Annual Returns" },
      { type: "para", text: "Annual returns can be filed through the CAC e-filing portal or through an accredited filing agent such as Formation. The filing requires your current statutory register information, details of any changes to directors, shareholders, or registered address since the previous filing, and the prescribed CAC fee. Formation's annual returns service is available from ₦25,000 and includes preparation, e-filing, and confirmation receipt." },
      { type: "heading", text: "What If You Have Never Filed?" },
      { type: "para", text: "Many companies incorporated several years ago have never filed a single annual return. This is more common than you might expect. Formation can regularise your position — filing outstanding returns for prior years, calculating and settling applicable late penalties, and setting up a compliance calendar to ensure you never miss a filing again." },
    ],
  },
  {
    id: 7,
    category: "operations",
    featured: false,
    title: "Everything Nigerian Employers Need to Know About PAYE, Pension, and NHF Deductions",
    excerpt: "The moment you hire your first employee in Nigeria, you take on a web of statutory obligations: PAYE deductions, pension contributions, NHF contributions, and NSITF levies. Failure to comply attracts penalties that compound monthly.",
    author: { name: "Ngozi Kalu", role: "Head of Operations", initials: "NK", color: "#373461" },
    date: "4 April 2025", readTime: "11 min read", views: "4,290",
    photo: "https://images.unsplash.com/photo-1607863680198-23d4b2565df0?auto=format&fit=crop&w=800&q=80",
    tags: ["PAYE", "Pension", "NHF", "Payroll", "HR"],
    body: [
      { type: "para", text: "When a Nigerian business hires its first employee, it enters a web of statutory deduction obligations that are more complex than most founders anticipate. Understanding what you owe, to whom, and by when is essential — non-compliance attracts penalties that accumulate monthly and can result in significant liabilities." },
      { type: "heading", text: "PAYE: Pay As You Earn" },
      { type: "para", text: "PAYE is income tax deducted from employees' salaries and remitted to the relevant State Internal Revenue Service (SIRS). The applicable state is the state in which your employee works, not where your company is registered. As an employer, you are responsible for calculating the correct PAYE deduction for each employee, deducting it from their monthly salary, and remitting the total collected to the SIRS by the 10th of the following month." },
      { type: "para", text: "PAYE is calculated on consolidated relief allowances and applicable tax rates. The current personal income tax rates range from 7% on the first ₦300,000 of taxable income to 24% on income above ₦3.2 million. Getting the calculation wrong — in either direction — creates liability." },
      { type: "heading", text: "Pension Contributions" },
      { type: "para", text: "Under the Pension Reform Act 2014, every employer with 15 or more employees must enroll them in the Contributory Pension Scheme. Employees contribute 8% of their monthly emoluments; employers contribute a minimum of 10%. Both contributions are made to the employee's chosen Pension Fund Administrator (PFA). Remittance must be made within 7 working days of salary payment." },
      { type: "heading", text: "National Housing Fund (NHF)" },
      { type: "para", text: "Every Nigerian employee earning ₦3,000 per month or more is required to contribute 2.5% of their basic salary to the National Housing Fund, managed by the Federal Mortgage Bank of Nigeria (FMBN). As an employer, you deduct this from salary and remit monthly. Employees who contribute to the NHF for a minimum of 6 months become eligible to apply for housing loans at concessionary rates." },
      { type: "heading", text: "NSITF: Employee Compensation Levy" },
      { type: "para", text: "The Nigeria Social Insurance Trust Fund (NSITF) levy requires employers to contribute 1% of total monthly payroll to fund compensation for employees who suffer workplace injuries or occupational diseases. This is an employer-only contribution — it is not deducted from employees' salaries. Remittance is monthly." },
      { type: "heading", text: "Formation's Payroll Service" },
      { type: "para", text: "Formation's payroll service handles all four of these obligations: calculating correct PAYE for each employee, generating payslips, remitting pension to individual PFAs, and settling NHF and NSITF contributions — all within statutory deadlines. Monthly payroll service starts from ₦35,000 for teams of up to 10 employees." },
    ],
  },
  {
    id: 8,
    category: "growth",
    featured: false,
    title: "How to Open a Corporate Bank Account in Nigeria: The Complete Document Checklist",
    excerpt: "Opening a corporate bank account in Nigeria is more document-intensive than most founders expect. Banks require a certified copy of your CAC certificate, MEMART, board resolution, director KYC documents, a utility bill, and a Tax Identification Number — at minimum.",
    author: { name: "Adewale Okafor", role: "CEO, Formation", initials: "AO", color: "#373461" },
    date: "20 March 2025", readTime: "8 min read", views: "6,042",
    photo: "https://images.unsplash.com/photo-1601597111158-2fceff292cdc?auto=format&fit=crop&w=800&q=80",
    tags: ["Corporate Banking", "Bank Account", "KYC", "CAC"],
    body: [
      { type: "para", text: "Opening a corporate bank account in Nigeria is the single most common post-registration task Formation helps clients with — and it is consistently more document-intensive than founders anticipate. Banks' KYC requirements are strict, and a single missing or incorrectly certified document means starting the process again." },
      { type: "heading", text: "Universal Requirements (All Banks)" },
      { type: "list", items: [
        "Certified True Copy of CAC Certificate of Incorporation (certified by CAC directly, not by a third party)",
        "Certified True Copy of Memorandum and Articles of Association",
        "Certified True Copy of CAC Form CAC 1.1 (or Form C02/C07 for older registrations)",
        "Board resolution authorising the account opening and naming signatories",
        "Valid government-issued ID for each director (National ID, international passport, or driver's licence)",
        "Utility bill not older than 3 months for each director",
        "Recent utility bill for the company's registered office address",
        "Company Tax Identification Number (TIN) certificate",
        "Two completed account opening forms (the bank's own forms)",
        "Two passport photographs of each signatory",
      ]},
      { type: "heading", text: "Additional Requirements for Some Banks" },
      { type: "list", items: [
        "Company profile or business plan (common for new companies)",
        "Evidence of business transactions or contracts (for SME account tiers)",
        "Reference letter from an existing customer (some legacy banks)",
        "BVN for all directors and signatories",
        "NIN for all directors and signatories",
        "Evidence of registered business address (not just utility bill)",
      ]},
      { type: "heading", text: "Certification: A Common Point of Failure" },
      { type: "para", text: "Banks require certified true copies of CAC documents — not plain photocopies, not self-certified copies, not copies certified by your lawyer. The certification must be by the CAC itself (with the CAC's official stamp) or, for copies obtained through Formation, certified by our accredited agent status. This is where many applicants fail: presenting uncertified or incorrectly certified copies." },
      { type: "heading", text: "Which Bank Should You Choose?" },
      { type: "para", text: "For most newly incorporated Nigerian SMEs, we recommend First Bank, Zenith Bank, GTBank, or Access Bank for their established SME account products and branch network. Digital-first founders may prefer Stanbic IBTC's online onboarding or one of the digital business banking platforms. Formation can facilitate introductions to relationship managers at selected banks who specialise in new business account openings." },
      { type: "heading", text: "Formation's Bank-Ready KYC Folder" },
      { type: "para", text: "Every Formation Growth and Launch package includes a bank-ready KYC folder: a professionally organised document pack with all CAC-certified documents, a company profile page, and a pre-drafted board resolution for account opening — designed to satisfy the KYC requirements of any major Nigerian bank from day one." },
    ],
  },
  {
    id: 9,
    category: "tax",
    featured: false,
    title: "VAT in Nigeria: When You Must Register, How to File, and What the Penalties Are",
    excerpt: "Value Added Tax registration becomes mandatory for every Nigerian business whose annual turnover reaches ₦25 million. Once registered, you must charge 7.5% on taxable supplies, file monthly VAT returns, and remit collected VAT to the FIRS — all within strict deadlines.",
    author: { name: "Olumide Adeyemi", role: "Tax Advisory Specialist", initials: "OA", color: "#373461" },
    date: "8 March 2025", readTime: "9 min read", views: "3,884",
    photo: "https://images.unsplash.com/photo-1579621970795-87facc2f976d?auto=format&fit=crop&w=800&q=80",
    tags: ["VAT", "FIRS", "Tax Compliance", "Finance Act"],
    body: [
      { type: "para", text: "Value Added Tax (VAT) is a consumption tax levied on the supply of goods and services in Nigeria. The current rate is 7.5% following the amendment introduced by the Finance Act 2020. While it is ultimately borne by the final consumer, it is collected and remitted to the Federal Inland Revenue Service (FIRS) by registered businesses at each stage of the supply chain." },
      { type: "heading", text: "When Must You Register for VAT?" },
      { type: "para", text: "VAT registration is mandatory for every person or entity (individual, company, or partnership) whose annual turnover from taxable supplies exceeds ₦25 million. This threshold was introduced by the Finance Act 2019. Businesses below the threshold may still register voluntarily to claim input VAT credits." },
      { type: "para", text: "The ₦25 million threshold is cumulative — not per-transaction. If your business expects to reach this level of revenue in any 12-month period, you should register proactively rather than waiting until you have already crossed the threshold, as late registration attracts penalties." },
      { type: "heading", text: "What Are VAT-Exempt Supplies?" },
      { type: "para", text: "Not all goods and services attract VAT. Under the VAT Act (as amended), the following are exempt: basic food items and agricultural produce, medical and pharmaceutical products, educational materials, exported services, and goods purchased by diplomats. If your business operates in an exempt sector, you should verify your VAT status with Formation's tax team." },
      { type: "heading", text: "How to File VAT Returns" },
      { type: "para", text: "Registered businesses must file monthly VAT returns using Form 002 (the VAT return form) by the 21st of the month following the tax period. The return discloses output VAT (collected from customers) and input VAT (paid on purchases). The net amount — output minus input — is remitted to the FIRS. Filing is done through the FIRS TaxPro-Max portal or at any FIRS office." },
      { type: "heading", text: "Penalties for Non-Compliance" },
      { type: "list", items: [
        "Failure to register: ₦50,000 for the first month, ₦25,000 for each subsequent month",
        "Failure to file returns: ₦50,000 for the first month, ₦25,000 subsequently",
        "Failure to remit: 150% of the unremitted amount plus interest",
        "Issuing incorrect VAT invoices: ₦50,000 per invoice",
      ]},
      { type: "cta", text: "Formation registers your business for VAT, sets up your FIRS TaxPro-Max account, and provides a monthly filing template — so your business is VAT-compliant from day one." },
    ],
  },
  {
    id: 10,
    category: "branding",
    featured: false,
    title: "Does Your Nigerian Business Need a Website in 2025? (The Answer Is Yes — Here's Why)",
    excerpt: "In 2025, your website is not a marketing accessory — it is your primary credibility signal. Before a Lagos investor takes a meeting, before an Abuja procurement officer approves a tender, before a Port Harcourt corporate client signs a contract, they check your website.",
    author: { name: "Emeka Igwe", role: "Director of Brand & Creative", initials: "EI", color: "#373461" },
    date: "22 February 2025", readTime: "7 min read", views: "2,511",
    photo: "https://images.unsplash.com/photo-1547658719-da2b51169166?auto=format&fit=crop&w=800&q=80",
    tags: ["Website", "Digital Presence", "Business Website", "SEO"],
    body: [
      { type: "para", text: "A decade ago, a professional email address and a printed company profile were sufficient credentials for a Nigerian business entering a new client relationship. In 2025, the first thing any serious commercial counterpart will do before taking a meeting, approving a tender, or signing a contract is search for your business online. If nothing comes up — or if what comes up is a placeholder page or a poorly designed website — the credibility you have built in person evaporates instantly." },
      { type: "heading", text: "What Your Website Communicates" },
      { type: "para", text: "A professional website tells anyone who finds it several things simultaneously: that your business is real, that it is organised, that it has taken the trouble to present itself professionally, and that it is likely still in operation. An absent or broken website communicates the opposite of all of these. In Nigerian corporate culture — where trust and credibility must be established before significant commercial relationships can develop — the website is now a baseline expectation, not a nice-to-have." },
      { type: "heading", text: "What a Business Website Actually Needs" },
      { type: "list", items: [
        "A clear homepage that immediately communicates who you are, what you do, and who you serve",
        "An About Us page with real information about your company's history, team, and credentials",
        "A Services or Products page with sufficient detail to answer a prospective client's first questions",
        "A Contact page with multiple ways to reach you — phone, email, address, and ideally WhatsApp",
        "A professional domain name (.com.ng or .ng for Nigerian businesses is strongly preferred)",
        "An SSL certificate — every modern browser now flags unencrypted sites as 'Not Secure'",
        "Mobile responsiveness — over 70% of Nigerian web traffic is mobile",
      ]},
      { type: "heading", text: "What It Should NOT Have" },
      { type: "list", items: [
        "Under-construction pages or placeholder content",
        "Stock photos that clearly do not represent your actual business",
        "Broken links, missing images, or pages that do not load on mobile",
        "A generic free-hosting URL (yourcompany.wix.com sends the wrong signal)",
        "Spelling errors or grammatical mistakes in body copy",
      ]},
      { type: "heading", text: "What Does a Professional Nigerian Business Website Cost?" },
      { type: "para", text: "Formation's business website service starts at ₦180,000 for a fully custom, mobile-first, up to 8-page website — including hosting for 12 months, SSL certificate, contact form, WhatsApp integration, and Google Analytics setup. This is the all-in price: no hidden charges for revisions, domain registration, or go-live support." },
    ],
  },
  {
    id: 11,
    category: "formation",
    featured: false,
    title: "Trademark Registration in Nigeria: How to Protect Your Brand Name and Logo",
    excerpt: "Registering your trademark is one of the most cost-effective investments a Nigerian business can make — and one of the most overlooked. Without a registered trademark, a competitor can legally adopt a name or logo confusingly similar to yours.",
    author: { name: "Fatima Aliyu", role: "Director of Client Advisory", initials: "FA", color: "#373461" },
    date: "10 February 2025", readTime: "10 min read", views: "2,133",
    photo: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=800&q=80",
    tags: ["Trademark", "Intellectual Property", "Brand Protection", "Registry"],
    body: [
      { type: "para", text: "Trademark registration gives your business the exclusive legal right to use a name, logo, tagline, or other distinctive mark in commerce — and the right to prevent others from using confusingly similar marks without your permission. In Nigeria, trademark registration is handled by the Trademarks, Patents and Designs Registry under the Commercial Law Department of the Federal Ministry of Industry, Trade and Investment." },
      { type: "heading", text: "Why Register Your Trademark?" },
      { type: "list", items: [
        "Legal protection: A registered trademark gives you statutory rights to take action against infringers in the Nigerian courts.",
        "Deterrence: A registered trademark, once published in the Trade Marks Journal, discourages competitors from adopting similar marks.",
        "Asset value: Registered trademarks are commercial assets that can be licensed, assigned, and used as collateral.",
        "International protection: Nigerian trademark registration can serve as a basis for trademark applications in other countries under the Madrid System.",
        "Brand investment protection: Every naira you spend building brand awareness is at risk if your mark can be imitated without consequence.",
      ]},
      { type: "heading", text: "The Nice Classification System" },
      { type: "para", text: "Nigeria uses the Nice Classification System, which divides all goods and services into 45 classes. Trademark protection in Nigeria is class-specific — a registered trademark in Class 9 (electronics) does not prevent another party from using the same name in Class 43 (restaurants). Formation advises clients on which class or classes are most important for their business." },
      { type: "heading", text: "The Registration Process" },
      { type: "para", text: "A trademark application in Nigeria begins with a clearance search — checking the Registry's database for identical or confusingly similar marks in your chosen classes. Formation conducts this search before filing to assess registrability. The application (TM-50 form) is then submitted with the prescribed Registry fee. The Registry examines the mark and, if accepted, publishes it in the Trade Marks Journal for a 60-day opposition period. If no opposition is filed, the certificate of registration is issued." },
      { type: "heading", text: "Timeline and Cost" },
      { type: "para", text: "The Nigerian trademark registration process typically takes 12–18 months from filing to certificate issuance — the Registry's processing backlog is the primary driver of this timeline. Formation's trademark service starts at ₦55,000 per class, inclusive of Registry fees, clearance search, and all correspondence management." },
    ],
  },
  {
    id: 12,
    category: "operations",
    featured: false,
    title: "The Nigerian Entrepreneur's Guide to the Nigeria Data Protection Act 2023",
    excerpt: "The Nigeria Data Protection Act 2023 places binding obligations on every organisation that processes personal data. Penalties can reach ₦10 million or 2% of annual gross revenue. If your business collects customer emails, processes employee records, or runs a website with a contact form, this law applies to you.",
    author: { name: "Fatima Aliyu", role: "Director of Client Advisory", initials: "FA", color: "#373461" },
    date: "28 January 2025", readTime: "13 min read", views: "1,720",
    photo: "https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=800&q=80",
    tags: ["NDPA", "Data Protection", "NDPC", "Compliance"],
    body: [
      { type: "para", text: "The Nigeria Data Protection Act 2023 (NDPA), signed into law on 12 June 2023, is Nigeria's first comprehensive data protection statute. It supersedes the Nigeria Data Protection Regulation (NDPR) 2019 and establishes the Nigeria Data Protection Commission (NDPC) as the principal regulatory authority. For Nigerian businesses, the NDPA is not optional — it applies to every organisation that collects, stores, or processes personal data, regardless of size." },
      { type: "heading", text: "Who Does the NDPA Apply To?" },
      { type: "para", text: "The NDPA applies to any person, organisation, or institution in Nigeria that processes personal data — and to foreign organisations that process the personal data of individuals located in Nigeria. Personal data means any information that can identify a living person: names, email addresses, phone numbers, photographs, employee records, customer transaction histories, or health information." },
      { type: "list", items: [
        "Every Nigerian business with a website that has a contact form or newsletter signup",
        "Every employer that maintains employee personnel files",
        "Every business that collects customer names and contact details",
        "Every e-commerce platform that processes customer orders",
        "Every healthcare provider that maintains patient records",
      ]},
      { type: "heading", text: "Key Obligations Under the NDPA" },
      { type: "list", items: [
        "Lawful basis: You must have a lawful basis for processing personal data — consent, contract, legal obligation, vital interests, public task, or legitimate interests.",
        "Privacy notice: You must tell individuals what personal data you collect, why you collect it, how long you retain it, and their rights.",
        "Data minimisation: You must collect only the minimum personal data necessary for your stated purpose.",
        "Data Subject Rights: Individuals have rights to access, correct, delete, and port their personal data. You must be able to respond to these requests.",
        "Data Breach Notification: A personal data breach must be reported to the NDPC within 72 hours of discovery if it poses a risk to individuals.",
      ]},
      { type: "heading", text: "Penalties for Non-Compliance" },
      { type: "para", text: "The NDPA imposes significant financial penalties for breach. For data controllers and processors in the private sector, the maximum administrative fine is ₦10 million or 2% of annual gross revenue (whichever is higher) for general violations, rising to ₦50 million or 4% of annual gross revenue for the most serious breaches — those involving unlawful processing of children's data or transfers of data to countries without adequate protection." },
      { type: "cta", text: "Formation's NDPA compliance service covers data mapping, privacy policy drafting, data subject request procedures, and fractional Data Protection Officer (DPO) services on retainer." },
    ],
  },
];

/* ══════════════════════════════════════════════════════════
   GUIDES — with full body content
══════════════════════════════════════════════════════════ */
const GUIDES = [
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

const ALL_TAGS = Array.from(new Set([...ARTICLES, ...GUIDES].flatMap(i => i.tags))).sort();

/* ══════════════════════════════════════════════════════════
   ARTICLE MODAL
══════════════════════════════════════════════════════════ */
function ArticleModal({ item, isGuide, onClose }) {
  const scrollRef = useRef(null);
  const color = isGuide ? item.color : getCatColor(item.category);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [onClose]);

  const Icon = isGuide ? item.icon : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      style={{ background: "rgba(10,31,28,0.70)", backdropFilter: "blur(6px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={scrollRef}
        className="relative flex h-[98vh] w-full max-w-[98vw] flex-col overflow-hidden rounded-t-xl bg-white sm:h-[98vh] sm:rounded-xl"
        style={{ boxShadow: "0 32px 80px rgba(10,31,28,0.30)" }}
      >
        {/* Fixed close button */}
        <button
          onClick={onClose}
          aria-label="Close article"
          className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-md backdrop-blur-sm text-[#0A1F1C]/50 hover:text-[#0A1F1C] hover:bg-white transition-all"
        >
          <X size={18} />
        </button>

        {/* Hero image */}
        <div className="relative h-22 shrink-0 overflow-hidden sm:h-32">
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
          <div className="absolute bottom-4 left-5 flex items-center gap-2">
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
                {getCatLabel(item.category)}
              </span>
            )}
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto">
          {/* Header */}
          <div className="border-b border-[#0A1F1C]/8 px-6 py-6 sm:px-8">
            <h2 className="font-serif text-2xl font-semibold leading-snug text-[#0A1F1C] sm:text-3xl">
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
          <div className="px-6 py-7 sm:px-8">
            {(item.body || []).map((block, i) => {
              if (block.type === "para") {
                return <p key={i} className="mb-4 text-[15px] leading-[1.8] text-[#0A1F1C]/70">{block.text}</p>;
              }
              if (block.type === "heading") {
                return (
                  <h3 key={i} className="mb-3 mt-7 font-serif text-xl font-semibold text-[#0A1F1C]" style={{ color }}>
                    {block.text}
                  </h3>
                );
              }
              if (block.type === "list") {
                return (
                  <ul key={i} className="mb-5 space-y-2.5">
                    {block.items.map((item, j) => (
                      <li key={j} className="flex items-start gap-2.5 text-[14px] leading-relaxed text-[#0A1F1C]/70">
                        <Check size={14} strokeWidth={2.5} className="mt-0.5 shrink-0" style={{ color }} />
                        {item}
                      </li>
                    ))}
                  </ul>
                );
              }
              if (block.type === "cta") {
                return (
                  <div key={i} className="mt-8 rounded-2xl p-6 text-white" style={{ background: color }}>
                    <p className="text-[14px] leading-relaxed opacity-90 mb-4">{block.text}</p>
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
            <div className="mt-10 flex items-center justify-between border-t border-[#0A1F1C]/8 pt-6">
              <div className="flex gap-2">
                <button className="flex items-center gap-1.5 rounded-full border border-[#0A1F1C]/10 px-4 py-2 text-[12px] font-medium text-[#0A1F1C]/55 hover:border-[#373461]/30 hover:text-[#373461] transition-colors">
                  <Bookmark size={13} /> Save
                </button>
                <button className="flex items-center gap-1.5 rounded-full border border-[#0A1F1C]/10 px-4 py-2 text-[12px] font-medium text-[#0A1F1C]/55 hover:border-[#373461]/30 hover:text-[#373461] transition-colors">
                  <Share2 size={13} /> Share
                </button>
              </div>
              <a
                href="#"
                className="flex items-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
                style={{ background: color }}
              >
                Speak to an advisor <ArrowRight size={13} />
              </a>
            </div>
          </div>
        </div>
      </div>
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
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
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
function ArticleCard({ article, onTagClick, onOpen }) {
  const color = getCatColor(article.category);
  return (
    <article
      onClick={onOpen}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#0A1F1C]/10 cursor-pointer"
    >
      <div className="relative h-48 overflow-hidden">
        <img src={article.photo} alt={article.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A1F1C]/60 to-transparent" />
        <span className="absolute left-4 top-4 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-white" style={{ background: color }}>
          {getCatLabel(article.category)}
        </span>
        <span className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-[10px] text-white/70 backdrop-blur-sm">
          <Eye size={10} /> {article.views}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-serif text-[17px] font-semibold leading-snug text-[#0A1F1C] group-hover:text-[#373461] transition-colors line-clamp-3">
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
   GUIDE CARD
══════════════════════════════════════════════════════════ */
function GuideCard({ guide, onOpen }) {
  const Icon = guide.icon;
  return (
    <div onClick={onOpen}
      className="group flex gap-5 overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white p-0 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#0A1F1C]/10 cursor-pointer">
      <div className="relative w-36 shrink-0 overflow-hidden sm:w-44">
        <img src={guide.photo} alt={guide.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <div className="absolute inset-0" style={{ background: `linear-gradient(to right, transparent 60%, ${guide.color}99)` }} />
      </div>
      <div className="flex flex-1 flex-col py-5 pr-5">
        <div className="mb-2 flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: guide.color + "15" }}>
            <Icon size={14} style={{ color: guide.color }} />
          </span>
          <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: guide.color }}>Complete Guide</span>
        </div>
        <h3 className="font-serif text-lg font-semibold leading-snug text-[#0A1F1C] group-hover:text-[#373461] transition-colors line-clamp-2">{guide.title}</h3>
        <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-[#0A1F1C]/60 line-clamp-2 hidden sm:block">{guide.description}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1 text-[11px] text-[#0A1F1C]/45"><BookOpen size={11} /> {guide.chapters} chapters</span>
          <span className="flex items-center gap-1 text-[11px] text-[#0A1F1C]/45"><Clock size={11} /> {guide.readTime}</span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold group-hover:gap-2 transition-all" style={{ color: guide.color }}>
          Read guide <ChevronRight size={13} />
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════ */
export default function BlogPage() {
  const [mobileMenu, setMobileMenu] = useState(false);
  const [activeCategory, setActiveCat] = useState("all");
  const [searchQuery, setSearch] = useState("");
  const [activeTag, setActiveTag] = useState(null);
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [openItem, setOpenItem] = useState(null);   // { item, isGuide }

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

  const popularArticles = [...ARTICLES]
    .sort((a, b) => parseInt(b.views.replace(",", "")) - parseInt(a.views.replace(",", "")))
    .slice(0, 5);

  function handleTagClick(tag) { setActiveTag(p => p === tag ? null : tag); setActiveCat("all"); }
  function handleSubscribe(e) { e.preventDefault(); if (email.trim()) setSubscribed(true); }
  function openArticle(article) { setOpenItem({ item: article, isGuide: false }); }
  function openGuide(guide) { setOpenItem({ item: guide, isGuide: true }); }

  return (
    <>

      <Head title="Blog - DAS Formation">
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

   

      {/* ════ HERO ════ */}
      <section className="relative overflow-hidden bg-linear-to-r from-[#1e1c36] to-[#131123]">
        
        <div className="relative z-10 mx-auto max-full px-6 py-16 lg:px-10 lg:py-20">
          <div className="flex items-center gap-2 mb-5">
            <span className="h-px w-8 bg-gray-600" />
            <span className="text-xs font-semibold uppercase tracking-widest text-gray-600">Blog & Business Guides</span>
          </div>
          <div className="grid grid-cols-1 items-end gap-8 ">
            <div>
              <h1 className="font-serif text-[3rem] leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.5rem]">
                Practical guides for Nigerian{" "}
                <span className="italic ">business builders.</span>
              </h1>
              {/* <p className="mt-4 text-[16px] leading-relaxed text-white/60 max-full">
                CAC registration guides, tax compliance walkthroughs, branding insights, and operational advice — written by Formation's team. Click any article or guide to read the full content.
              </p> */}
            </div>
            <div>
              <div className="relative">
                <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
                <input type="text" value={searchQuery} onChange={e => setSearch(e.target.value)}
                  placeholder="Search articles, guides, topics…"
                  className="max-w-4xl rounded-xl border border-white/12 bg-white/8 py-4 pl-11 pr-4 text-[15px] text-white placeholder:text-white/30 outline-none focus:border-[#D4A954]/40 focus:ring-2 focus:ring-[#D4A954]/10 transition" />
                {searchQuery && <button onClick={() => setSearch("")} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60"><X size={16} /></button>}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {["CAC Registration","CAMA 2020","Tax Clearance","Annual Returns"].map(q => (
                  <button key={q} onClick={() => setSearch(q)}
                    className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-[11px] font-medium text-white/45 hover:border-white/25 hover:text-white/70 transition-colors">{q}</button>
                ))}
              </div>
            </div>
          </div>
          
        </div>
      </section>

      {/* ════ FEATURED ARTICLE ════ */}
      {featuredArticle && (
        <section className="mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
          <div className="flex items-center gap-2 mb-6">
            <span className="h-px w-8 bg-[#373461]" />
            <span className="text-xs font-semibold uppercase tracking-widest text-[#373461]">Featured article</span>
          </div>
          <div onClick={() => openArticle(featuredArticle)}
            className="group grid grid-cols-1 gap-0 overflow-hidden rounded-3xl border border-[#0A1F1C]/8 bg-white shadow-sm transition-all duration-200 hover:shadow-xl hover:shadow-[#0A1F1C]/10 cursor-pointer lg:grid-cols-[1.2fr_1fr]">
            <div className="relative h-64 overflow-hidden lg:h-auto">
              <img src={featuredArticle.photo} alt={featuredArticle.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#0A1F1C]/20" />
              <span className="absolute left-5 top-5 rounded-full bg-[#373461] px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
                {getCatLabel(featuredArticle.category)}
              </span>
            </div>
            <div className="flex flex-col p-8 lg:p-10">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp size={14} className="text-[#D4A954]" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#D4A954]">Most read this month</span>
              </div>
              <h2 className="font-serif text-2xl font-semibold text-[#0A1F1C] leading-snug group-hover:text-[#373461] transition-colors lg:text-3xl">{featuredArticle.title}</h2>
              <p className="mt-3 flex-1 text-[14px] leading-relaxed text-[#0A1F1C]/65">{featuredArticle.excerpt}</p>
              <div className="mt-5 flex flex-wrap gap-1.5 mb-5">
                {featuredArticle.tags.map(tag => (
                  <button key={tag} onClick={e => { e.stopPropagation(); handleTagClick(tag); }}
                    className="rounded-full border border-[#0A1F1C]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#0A1F1C]/50 hover:border-[#373461]/30 hover:text-[#373461] transition-colors">{tag}</button>
                ))}
              </div>
              <div className="border-t border-[#0A1F1C]/6 pt-5 flex items-center justify-between">
                <AuthorChip author={featuredArticle.author} date={featuredArticle.date} readTime={featuredArticle.readTime} />
                <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#373461] group-hover:gap-2.5 transition-all">Read article <ArrowRight size={14} /></span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ════ CATEGORY FILTER + ARTICLES ════ */}
      <section className="mx-auto max-w-7xl px-6 pb-16 lg:px-10 lg:pb-20">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map(cat => (
              <button key={cat.id} onClick={() => { setActiveCat(cat.id); setActiveTag(null); }}
                className="rounded-full border px-4 py-2 text-[12px] font-semibold transition-all"
                style={{ background: activeCategory === cat.id ? cat.color : "#FFF", borderColor: activeCategory === cat.id ? cat.color : "rgba(10,31,28,0.09)", color: activeCategory === cat.id ? "#fff" : "rgba(10,31,28,0.60)" }}>
                {cat.label}
                <span className="ml-1.5 opacity-60">{cat.id === "all" ? regularArticles.length : regularArticles.filter(a => a.category === cat.id).length}</span>
              </button>
            ))}
          </div>
          {(activeTag || activeCategory !== "all" || searchQuery) && (
            <button onClick={() => { setActiveCat("all"); setActiveTag(null); setSearch(""); }} className="text-[12px] font-semibold text-[#373461] hover:underline whitespace-nowrap">Clear filters</button>
          )}
        </div>

        {activeTag && (
          <div className="mb-6 flex items-center gap-2">
            <Tag size={13} className="text-[#373461]" />
            <span className="text-[13px] font-semibold text-[#0A1F1C]">Tagged: {activeTag}</span>
            <button onClick={() => setActiveTag(null)} className="ml-1 text-[#0A1F1C]/35 hover:text-[#B3401F]"><X size={13} /></button>
          </div>
        )}

        {filteredArticles.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredArticles.map(article => (
              <ArticleCard key={article.id} article={article} onTagClick={handleTagClick} onOpen={() => openArticle(article)} />
            ))}
          </div>
        ) : (
          <div className="py-20 text-center rounded-2xl border border-[#0A1F1C]/8 bg-white">
            <BookOpen size={40} className="mx-auto mb-4 text-[#0A1F1C]/20" />
            <p className="text-[15px] font-semibold text-[#0A1F1C]/50">No articles match your search.</p>
            <button onClick={() => { setSearch(""); setActiveCat("all"); setActiveTag(null); }} className="mt-4 text-[13px] font-semibold text-[#373461] hover:underline">Show all articles</button>
          </div>
        )}
      </section>

      {/* ════ NEWSLETTER ════ */}
      <section className="bg-linear-to-r from-gray-900 to-gray-600">
        <div className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-3">Free weekly newsletter</p>
              <h2 className="font-serif text-2xl font-semibold text-white sm:text-3xl">CAC updates, compliance guides, and business resources — weekly.</h2>
              <p className="mt-3 text-[14px] text-white/60">Join 8,400+ Nigerian entrepreneurs. No spam. Unsubscribe at any time.</p>
            </div>
            <div>
              {subscribed ? (
                <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-5 py-4">
                  <Mail size={16} className="text-blue-500 shrink-0" />
                  <p className="font-semibold text-white">You're subscribed! Check your inbox to confirm.</p>
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="space-y-3">
                  <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                    placeholder="yourname@company.com"
                    className="w-full rounded-xl border border-white/15 bg-white/10 px-4 py-3.5 text-[14px] text-white placeholder:text-white/35 outline-none focus:border-white/30 transition" />
                  <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-500 py-3.5 text-[14px] font-semibold text-white hover:bg-blue-600 transition-colors">
                    Subscribe — it's free <ArrowRight size={14} />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>



      

      {/* ════ ARTICLE / GUIDE MODAL ════ */}
      {openItem && (
        <ArticleModal item={openItem.item} isGuide={openItem.isGuide} onClose={() => setOpenItem(null)} />
      )}
    </div>
    <CTAFooter />

    </>
  );
}
