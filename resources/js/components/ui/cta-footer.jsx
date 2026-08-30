import React, { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  Phone,
  Mail,
  MapPin,
  Twitter,
  Linkedin,
  Facebook,
  Instagram,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";

/**
 * Formation — CTA + Footer
 * CTA: dark blue/purple (#1c1a36) bold strip
 * Footer: deep gradient near-black with responsive link grid + bottom bar
 */

const FOOTER_LINKS = [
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
      { label: "Careers", href: "#" },
      { label: "Press & Media", href: "#" },
      { label: "Blog & Resources", href: "/blog" },
      { label: "Contact Us", href: "/contacts" },
    ],
  },
];

const SOCIALS = [
  { icon: Twitter,   label: "X (Twitter)", href: "#" },
  { icon: Linkedin,  label: "LinkedIn",    href: "#" },
  { icon: Facebook,  label: "Facebook",    href: "#" },
  { icon: Instagram, label: "Instagram",   href: "#" },
];

const LEGAL_LINKS = [
  "Privacy Policy",
  "Terms of Service",
  "Cookie Policy",
  "Refund Policy",
];

// Motion animation variants for scroll reveal
const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { 
    opacity: 1, 
    y: 0, 
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } 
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

export default function CTAFooter() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  function handleSubscribe(e) {
    e.preventDefault();
    if (email.trim()) setSubscribed(true);
  }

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
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl leading-[1.15] tracking-tight text-white">
                Ready to register your business?
              </h2>
              <p className="mt-4 max-w-xl text-base sm:text-lg leading-relaxed text-white/70">
                Join over 5,200 Nigerian businesses that chose Formation to handle their
                registration, address, and branding — so they could focus on building.
              </p>

              {/* Two CTA Action buttons */}
              <div className="mt-8 flex flex-col sm:flex-row flex-wrap gap-3.5 sm:gap-4">
                <button className="group flex items-center justify-center gap-2 rounded-full bg-blue-500 px-6 sm:px-7 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-blue-500/30 transition-all hover:bg-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/20 active:scale-98">
                  <span>Start your registration</span>
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </button>
                <button className="group flex items-center justify-center gap-2 rounded-full border border-white/25 px-6 sm:px-7 py-3.5 text-[15px] font-medium text-white transition-all hover:border-white/40 hover:bg-white/10 active:scale-98">
                  <Phone size={15} />
                  <span>Speak to an advisor</span>
                </button>
              </div>

              {/* Trust badges row */}
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2.5">
                {[
                  "No hidden fees",
                  "CAC registration in 48 hrs",
                  "Free lifetime support",
                ].map((t) => (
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
                <p className="font-serif text-lg font-semibold text-white">
                  Get business tips in your inbox
                </p>
                <p className="mt-1.5 text-xs sm:text-[13px] text-white/60 leading-normal">
                  CAC updates, compliance reminders, and Nigerian business guides — free, weekly.
                </p>

                {subscribed ? (
                  <div className="mt-5 flex items-center gap-2.5 rounded-2xl bg-white/15 px-4 py-3.5">
                    <ShieldCheck size={18} className="text-[#D4A954] shrink-0" />
                    <p className="text-xs sm:text-[14px] font-semibold text-white">
                      You're subscribed — welcome aboard.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubscribe} className="mt-5 space-y-3">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="yourname@company.com"
                      required
                      className="w-full rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/40 outline-none transition focus:border-white/40 focus:bg-white/15"
                    />
                    <button
                      type="submit"
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-semibold text-[#373461] transition hover:bg-white/90 active:scale-98 cursor-pointer"
                    >
                      <span>Subscribe — it's free</span>
                      <ChevronRight size={15} />
                    </button>
                  </form>
                )}

                <p className="mt-3 text-[11px] text-white/40">
                  No spam. Unsubscribe at any time.
                </p>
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
            <motion.div variants={fadeInUp} className="sm:col-span-2 lg:col-span-1">
              <div className="flex items-center gap-2">                
                <span className="font-serif text-xl font-semibold tracking-tight text-white">
                  DAS Formation
                </span>
              </div>

              <p className="mt-4 text-xs sm:text-sm leading-relaxed text-white/50 max-w-xs sm:max-w-none">
                Nigeria's end-to-end corporate formation platform. CAC-accredited, independently
                operated since 2015.
              </p>

              {/* Contact details */}
              <div className="mt-6 space-y-2.5">
                <a
                  href="tel:+2348001234567"
                  className="flex items-center gap-2.5 text-xs sm:text-[13px] text-white/50 transition-colors hover:text-white"
                >
                  <Phone size={14} className="text-blue-500 shrink-0" />
                  <span>0800 123 4567</span>
                </a>
                <a
                  href="mailto:hello@formation.ng"
                  className="flex items-center gap-2.5 text-xs sm:text-[13px] text-white/50 transition-colors hover:text-white"
                >
                  <Mail size={14} className="text-blue-500 shrink-0" />
                  <span>hello@dasformation.ng</span>
                </a>
                <div className="flex items-start gap-2.5 text-xs sm:text-[13px] text-white/50">
                  <MapPin size={14} className="mt-0.5 shrink-0 text-blue-500" />
                  <span>14 Bourdillon Road, Abuja, FCT, Nigeria</span>
                </div>
              </div>

              {/* Social links */}
              <div className="mt-6 flex items-center gap-2.5">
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
              <motion.div key={col.heading} variants={fadeInUp}>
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

          {/* Bottom links and legal bar */}
          <div className="mt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <p className="text-xs text-white/30">
              © {new Date().getFullYear()} Formation Corporate Services Ltd. RC 1234567. All rights reserved.
            </p>

            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {LEGAL_LINKS.map((label) => (
                <a
                  key={label}
                  href="#"
                  className="text-xs text-white/30 transition-colors hover:text-white/60"
                >
                  {label}
                </a>
              ))}
            </div>
          </div>

          {/* CAC Legal disclaimer */}
          <p className="mt-6 text-[11px] leading-relaxed text-white/20">
            Formation Corporate Services Ltd is a registered CAC filing agent operating in
            compliance with the Companies and Allied Matters Act (CAMA) 2020. We are not a
            law firm and do not provide legal advice. Registration services are subject to CAC
            approval and processing timelines. All prices are inclusive of applicable VAT.
          </p>
        </div>
      </footer>
    </>
  );
}