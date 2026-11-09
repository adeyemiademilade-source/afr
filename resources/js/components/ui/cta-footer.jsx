import React, { useState } from "react";
import { motion } from "motion/react";
import { router, usePage } from "@inertiajs/react";
import {
  ArrowRight,
  Phone,
  Mail,
  MapPin,
  Twitter,
  Linkedin,
  Facebook,
  Instagram,
} from "lucide-react";
import BookCallModal from "@/components/ui/book-call-modal";
import NewsletterSubscribeForm from "@/components/ui/newsletter-subscribe-form";
import CurrencySwitcher from "@/components/currency-switcher";

/**
 * Formation — CTA + Footer
 * CTA: dark blue/purple (#1c1a36) bold strip
 * Footer: deep gradient near-black with responsive link grid + bottom bar
 *
 * Content is site-wide and admin-editable (see Admin > Website Pages >
 * Site Footer (Global)) rather than per-page — this component renders
 * identically at the bottom of every marketing page, so it reads its
 * content from the `footer` prop Inertia shares on every request (see
 * HandleInertiaRequests::share()) rather than a page-specific `sections`
 * prop. An explicit `content` prop is still supported and takes
 * priority, matching pricing-section.jsx's packages/services pattern,
 * in case a page ever needs to override it directly.
 */

/**
 * Accepted payment cards, shown as small badge "pictures" in the footer.
 * Drawn as inline SVG (no image files or external requests to break) —
 * simplified marks, not the official brand artwork. Swap for licensed
 * logo files if brand-exact assets are needed. Payments run through
 * Paystack, which accepts all of these.
 */
const PAYMENT_CARDS = [
  {
    name: "Visa",
    svg: (
      <svg viewBox="0 0 48 30" className="h-full w-full" role="img" aria-label="Visa">
        <rect width="48" height="30" rx="4" fill="#fff" />
        <text x="24" y="20.5" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="15" fontWeight="800" fontStyle="italic" fill="#1A1F71">VISA</text>
      </svg>
    ),
  },
  {
    name: "Mastercard",
    svg: (
      <svg viewBox="0 0 48 30" className="h-full w-full" role="img" aria-label="Mastercard">
        <rect width="48" height="30" rx="4" fill="#fff" />
        <circle cx="19" cy="15" r="8.5" fill="#EB001B" />
        <circle cx="29" cy="15" r="8.5" fill="#F79E1B" />
        <path d="M24 8.6a8.5 8.5 0 0 1 0 12.8 8.5 8.5 0 0 1 0-12.8z" fill="#FF5F00" />
      </svg>
    ),
  },
  {
    name: "Verve",
    svg: (
      <svg viewBox="0 0 48 30" className="h-full w-full" role="img" aria-label="Verve">
        <rect width="48" height="30" rx="4" fill="#fff" />
        <text x="24" y="19.5" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12.5" fontWeight="800" fill="#00425F">verve</text>
        <rect x="9" y="22.5" width="30" height="2" rx="1" fill="#EE312A" />
      </svg>
    ),
  },
  {
    name: "American Express",
    svg: (
      <svg viewBox="0 0 48 30" className="h-full w-full" role="img" aria-label="American Express">
        <rect width="48" height="30" rx="4" fill="#2E77BC" />
        <text x="24" y="19" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="9.5" fontWeight="800" fill="#fff" letterSpacing="0.5">AMEX</text>
      </svg>
    ),
  },
];

/**
 * Paystack badge — the payment processor behind checkout. Simplified
 * inline SVG approximation of its stacked-bars mark + wordmark (not the
 * official artwork); swap in Paystack's licensed logo file if needed.
 */
function PaystackBadge() {
  return (
    <span
      title="Payments secured by Paystack"
      className="h-7 w-[5.5rem] overflow-hidden rounded-md ring-1 ring-white/15 sm:h-8 sm:w-24"
    >
      <svg viewBox="0 0 96 30" className="h-full w-full" role="img" aria-label="Paystack">
        <rect width="96" height="30" rx="4" fill="#fff" />
        <g fill="#00C3F7">
          <rect x="8" y="7" width="14" height="2.6" rx="1.3" />
          <rect x="8" y="11" width="14" height="2.6" rx="1.3" />
          <rect x="8" y="15" width="14" height="2.6" rx="1.3" />
          <rect x="8" y="19" width="8" height="2.6" rx="1.3" />
        </g>
        <text x="27" y="19.5" fontFamily="Arial, sans-serif" fontSize="12.5" fontWeight="700" fill="#011B33">paystack</text>
      </svg>
    </span>
  );
}

// Icons are stored as plain strings since JSON can't hold a component
// reference — this maps that string back to the actual icon component.
const SOCIAL_ICON_MAP = { Twitter, Linkedin, Facebook, Instagram };

// Fallback content, used only if the site-footer page hasn't been
// seeded/edited in the pages module yet (see PageContentSeeder /
// Admin > Website Pages > Site Footer (Global)).
const DEFAULT_FOOTER_LINKS = [
  {
    heading: "Formation",
    links: [
      { label: "Business Name Registration", href: "/business-registration#business-name" },
      { label: "Private Limited Company", href: "/business-registration#private-ltd" },
      { label: "Public Limited Company", href: "/business-registration#plc" },
      { label: "Incorporated Trustee (NGO)", href: "/business-registration#ngo" },
      { label: "Business Name Search", href: "/business-registration#reservation" },
      { label: "Formation Packages", href: "/packages" },
    ],
  },
  {
    heading: "Services",
    links: [
      { label: "Virtual Address – Lagos", href: "/services#address" },
      { label: "Virtual Address – Abuja", href: "/services#address" },
      { label: "Virtual Address – Port Harcourt", href: "/services#address" },
      { label: "Logo & Brand Identity", href: "/services#branding" },
      { label: "Business Website Design", href: "/services#branding" },
      { label: "Company Brochure Design", href: "/services#branding" },
    ],
  },
  {
    heading: "Compliance",
    links: [
      { label: "Annual Returns Filing", href: "/packages" },
      { label: "Change of Directors", href: "/packages" },
      { label: "Change of Address", href: "/packages" },
      { label: "Share Allotment", href: "/packages" },
      { label: "CAMA 2020 Audit", href: "/packages" },
      { label: "Document Retrieval", href: "/packages" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About Formation", href: "/about" },
      { label: "Meet the Team", href: "/team" },
      { label: "Careers", href: "/careers" },
      { label: "Press & Media", href: "/press" },
      { label: "Blog & Resources", href: "/blog" },
      { label: "Knowledge Base", href: "/knowledge-base" },
      { label: "Become a Vendor", href: "/become-a-vendor" },
      { label: "Contact Us", href: "/contacts" },
    ],
  },
];

const DEFAULT_SOCIALS = [
  { icon: Twitter,   label: "X (Twitter)", href: "#" },
  { icon: Linkedin,  label: "LinkedIn",    href: "#" },
  { icon: Facebook,  label: "Facebook",    href: "#" },
  { icon: Instagram, label: "Instagram",   href: "#" },
];

const DEFAULT_LEGAL_LINKS = [
  "Privacy Policy",
  "Terms of Service",
  "Cookie Policy",
  "Refund Policy",
];

// All four default labels have a real page behind them (see Admin >
// Website Pages > Privacy Policy / Terms of Service / Cookie Policy /
// Refund Policy). A relabeled entry an admin adds later that isn't in
// this map falls back to "#" rather than a broken link.
const LEGAL_LINK_HREFS = {
  "Privacy Policy": "/privacy-policy",
  "Terms of Service": "/terms-of-service",
  "Cookie Policy": "/cookie-policy",
  "Refund Policy": "/refund-policy",
};

// Motion animation variants for scroll reveal
const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { 
    opacity: 1, 
    y: 0, 
    transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } 
  }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.1,
    }
  }
};

export default function CTAFooter({ content: contentProp }) {
  const pageProps = usePage().props;
  const footer = contentProp ?? pageProps.footer ?? {};

  const cta = footer.cta ?? {
    heading: "Ready to register your business?",
    subtitle: "Join over 5,200 Nigerian businesses that chose Formation to handle their registration, address, and branding — so they could focus on building.",
    primaryButton: "Start your registration",
    secondaryButton: "Speak to an advisor",
    trustBadges: ["No hidden fees", "CAC registration in 48 hrs", "Free lifetime support"],
    newsletterTitle: "Get business tips in your inbox",
    newsletterSubtitle: "CAC updates, compliance reminders, and Nigerian business guides — free, weekly.",
  };
  const brand = footer.brand ?? {
    name: "DAS Formation",
    tagline: "Nigeria's end-to-end corporate formation platform. CAC-accredited, independently operated since 2015.",
    phone: "0800 123 4567",
    email: "hello@dasformation.ng",
    address: "14 Bourdillon Road, Abuja, FCT, Nigeria",
    copyright: "Formation Corporate Services Ltd. RC 1234567. All rights reserved.",
    disclaimer: "Formation Corporate Services Ltd is a registered CAC filing agent operating in compliance with the Companies and Allied Matters Act (CAMA) 2020. We are not a law firm and do not provide legal advice. Registration services are subject to CAC approval and processing timelines. All prices are inclusive of applicable VAT.",
  };
  const FOOTER_LINKS = footer.link_columns?.length ? footer.link_columns : DEFAULT_FOOTER_LINKS;
  const SOCIALS = footer.socials?.length
    ? footer.socials.map((s) => ({ ...s, icon: SOCIAL_ICON_MAP[s.icon] || Twitter }))
    : DEFAULT_SOCIALS;
  const LEGAL_LINKS = footer.legal_links?.length ? footer.legal_links : DEFAULT_LEGAL_LINKS;

  // Bottom CTA strip actions. primaryButton now goes to the /services
  // listing (pick a service, then use its detail page) instead of
  // opening the order wizard. secondaryButton keeps opening BookCallModal.
  const [bookCallOpen, setBookCallOpen] = useState(false);

  return (
    <>
      {/* ══════════════════════════════════════
          CTA SECTION
      ══════════════════════════════════════ */}
      <section className="relative overflow-hidden bg-[#1c1a36] font-sans antialiased">
        {/* Decorative background rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-[300px] w-[300px] sm:h-[420px] sm:w-[420px] rounded-full opacity-[0.08]"
          style={{
            background:
              "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -right-16 h-[250px] w-[250px] sm:h-[320px] sm:w-[320px] rounded-full opacity-[0.06]"
          style={{
            background:
              "radial-gradient(circle, transparent 0%, transparent 55%, #ffffff 56%, #ffffff 58%, transparent 59%)",
          }}
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-14 sm:py-20 lg:px-10 lg:py-24">
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
            className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12"
          >
            {/* Left: Heading & Call to action body */}
            <motion.div variants={fadeInUp} className="lg:col-span-7 xl:col-span-8">
              <h2 className="font-serif text-[1.6rem] font-bold sm:font-normal sm:text-4xl lg:text-5xl leading-[1.15] tracking-tight text-white">
                {cta.heading}
              </h2>
              <p className="mt-3 max-w-xl text-[15px] sm:mt-4 sm:text-lg leading-relaxed text-white/70">
                {cta.subtitle}
              </p>

              {/* Two CTA Action buttons */}
              <div className="mt-8 flex flex-col sm:flex-row flex-wrap gap-3.5 sm:gap-4">
                <button
                  type="button"
                  onClick={() => router.visit("/services")}
                  className="group flex cursor-pointer items-center justify-center gap-2 rounded-full bg-blue-500 px-6 sm:px-7 py-3 sm:py-3.5 text-sm sm:text-[15px] font-semibold text-white shadow-lg shadow-blue-500/30 transition-all hover:bg-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/20 active:scale-98"
                >
                  <span>{cta.primaryButton}</span>
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setBookCallOpen(true)}
                  className="group flex items-center justify-center gap-2 rounded-full border border-white/25 px-6 sm:px-7 py-3 sm:py-3.5 text-sm sm:text-[15px] font-medium text-white transition-all hover:border-white/40 hover:bg-white/10 active:scale-98"
                >
                  <Phone size={15} />
                  <span>{cta.secondaryButton}</span>
                </button>
              </div>

              {/* Trust badges row */}
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2.5">
                {(cta.trustBadges ?? []).map((t) => (
                  <span key={t} className="flex items-center gap-2 text-xs sm:text-[13px] text-white/60">
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-400 shrink-0" />
                    {t}
                  </span>
                ))}
              </div>
            </motion.div>

            {/* Right: Newsletter signup card */}
            <motion.div variants={fadeInUp} className="w-full lg:col-span-5 xl:col-span-4">
              <div className="mx-auto w-full max-w-md lg:max-w-none rounded-3xl border border-white/15 bg-white/10 p-6 sm:p-8 backdrop-blur-sm">
                <NewsletterSubscribeForm
                  title={cta.newsletterTitle}
                  subtitle={cta.newsletterSubtitle}
                  source="footer"
                  variant="dark"
                />
              </div>
            </motion.div>

          </motion.div>
        </div>
      </section>

      {/* ══════════════════════════════════════
          FOOTER
      ══════════════════════════════════════ */}
      <footer className="bg-gradient-to-t from-[#0a0914] to-[#111023] font-sans antialiased text-white">

        {/* Main footer section */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-12 sm:pt-16 pb-10 lg:px-10 lg:pt-20">
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={staggerContainer}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8"
          >

            {/* Brand column */}
            <motion.div variants={fadeInUp} className="text-center sm:col-span-2 sm:text-left lg:col-span-1">
              <div className="flex items-center justify-center gap-2 sm:justify-start">                
                <span className="font-serif text-xl font-semibold tracking-tight text-white">
                  {brand.name}
                </span>
              </div>

              <p className="mt-4 mx-auto max-w-xs text-xs sm:mx-0 sm:text-sm leading-relaxed text-white/50 sm:max-w-none">
                {brand.tagline}
              </p>

              {/* Contact details */}
              <div className="mt-6 flex flex-col items-center space-y-2.5 sm:items-start">
                <a
                  href={`tel:${brand.phone}`}
                  className="flex items-center gap-2.5 text-xs sm:text-[13px] text-white/50 transition-colors hover:text-white"
                >
                  <Phone size={14} className="text-blue-500 shrink-0" />
                  <span>{brand.phone}</span>
                </a>
                <a
                  href={`mailto:${brand.email}`}
                  className="flex items-center gap-2.5 text-xs sm:text-[13px] text-white/50 transition-colors hover:text-white"
                >
                  <Mail size={14} className="text-blue-500 shrink-0" />
                  <span>{brand.email}</span>
                </a>
                <div className="flex items-center gap-2.5 text-xs sm:items-start sm:text-[13px] text-white/50">
                  <MapPin size={14} className="mt-0.5 shrink-0 text-blue-500" />
                  <span>{brand.address}</span>
                </div>
              </div>

              {/* Social links */}
              <div className="mt-6 flex items-center justify-center gap-2.5 sm:justify-start">
                {SOCIALS.map(({ icon: Icon, label, href }) => (
                  <a
                    key={label}
                    href={href}
                    aria-label={label}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/40 transition-all hover:border-white/20 hover:bg-white/10 hover:text-white"
                  >
                    <Icon size={15} />
                  </a>
                ))}
              </div>
            </motion.div>

            {/* Navigation link columns */}
            {FOOTER_LINKS.map((col) => (
              <motion.div key={col.heading} variants={fadeInUp} className="text-center sm:text-left">
                <p className="mb-4 text-xs font-bold uppercase tracking-wider text-white/40">
                  {col.heading}
                </p>
                <ul className="space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        className="text-xs sm:text-[13px] text-white/50 transition-colors hover:text-white"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </motion.div>

          {/* Horizontal Divider */}
          <div className="mt-12 sm:mt-16 h-px w-full bg-white/10" />

          {/* Accepted payment cards */}
          <div className="mt-8 flex flex-col items-center gap-3 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/40">
              Secured by Paystack · We accept
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
              {PAYMENT_CARDS.map(({ name, svg }) => (
                <span
                  key={name}
                  title={name}
                  className="h-7 w-11 overflow-hidden rounded-md ring-1 ring-white/15 sm:h-8 sm:w-12"
                >
                  {svg}
                </span>
              ))}
              <PaystackBadge />
            </div>
          </div>

          {/* Bottom links and legal bar */}
          <div className="mt-8 flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <p className="text-xs text-white/30">
              © {new Date().getFullYear()} {brand.copyright}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:justify-start">
              <CurrencySwitcher tone="dark" />
              {LEGAL_LINKS.map((label) => (
                <a
                  key={label}
                  href={LEGAL_LINK_HREFS[label] || "#"}
                  className="text-xs text-white/30 transition-colors hover:text-white/60"
                >
                  {label}
                </a>
              ))}
            </div>
          </div>

          {/* CAC Legal disclaimer */}
          <p className="mt-6 text-center text-[11px] leading-relaxed text-white/20 sm:text-left">
            {brand.disclaimer}
          </p>
        </div>
      </footer>

      {bookCallOpen && <BookCallModal onClose={() => setBookCallOpen(false)} />}
    </>
  );
}