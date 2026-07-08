import React, { useState } from "react";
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
 * CTA: dark green (#0B6E4F) bold strip
 * Footer: deep near-black (#0A1F1C) with 4-column link grid + bottom bar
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
        {/* Decorative rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full opacity-[0.08]"
          style={{
            background:
              "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -right-16 h-[320px] w-[320px] rounded-full opacity-[0.06]"
          style={{
            background:
              "radial-gradient(circle, transparent 0%, transparent 55%, #ffffff 56%, #ffffff 58%, transparent 59%)",
          }}
        />

        <div className="relative z-10 mx-auto max-w-7xl px-6 py-20 lg:px-10 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1fr_auto]">

            {/* Left: copy */}
            <div>
              {/* <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-widest text-white/80">
                <ShieldCheck size={13} />
                CAC-accredited · All fees included
              </span> */}

              <h2 className="mt-5 font-serif text-[2.3rem] leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-[3rem]">
                Ready to register your business?
              </h2>
              <p className="mt-4 max-w-lg text-[17px] leading-relaxed text-white/65">
                Join over 5,200 Nigerian businesses that chose Formation to handle their
                registration, address, and branding — so they could focus on building.
              </p>

              {/* Two CTAs */}
              <div className="mt-8 flex flex-wrap gap-4">
                <button className="group flex items-center gap-2 rounded-full bg-blue-500 px-7 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-blue-500/30 transition-all hover:bg-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/20">
                  Start your registration
                  <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                </button>
                <button className="group flex items-center gap-2 rounded-full border border-white/25 px-7 py-3.5 text-[15px] font-medium text-white transition-all hover:border-white/40 hover:bg-white/10">
                  <Phone size={15} />
                  Speak to an advisor
                </button>
              </div>

              {/* Trust micro-row */}
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
                {[
                  "No hidden fees",
                  "CAC registration in 48 hrs",
                  "Free lifetime support",
                ].map((t) => (
                  <span key={t} className="flex items-center gap-1.5 text-[13px] text-white/55">
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                    {t}
                  </span>
                ))}
              </div>
            </div>

            {/* Right: newsletter signup card */}
            <div className="w-full max-w-sm lg:min-w-[320px]">
              <div className="rounded-3xl border border-white/15 bg-white/10 p-7 backdrop-blur-sm">
                <p className="font-serif text-lg font-semibold text-white">
                  Get business tips in your inbox
                </p>
                <p className="mt-1.5 text-[13px] text-white/55">
                  CAC updates, compliance reminders, and Nigerian business guides — free, weekly.
                </p>

                {subscribed ? (
                  <div className="mt-5 flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-3.5">
                    <ShieldCheck size={16} className="text-[#D4A954]" />
                    <p className="text-[14px] font-semibold text-white">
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
                      className="w-full rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-[14px] text-white placeholder:text-white/35 outline-none transition focus:border-white/35 focus:bg-white/15"
                    />
                    <button
                      type="submit"
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-[14px] font-semibold text-[#373461] transition hover:bg-white/90 active:scale-95"
                    >
                      Subscribe — it's free
                      <ChevronRight size={15} />
                    </button>
                  </form>
                )}

                <p className="mt-3 text-[11px] text-white/30">
                  No spam. Unsubscribe at any time.
                </p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════
          FOOTER
      ══════════════════════════════════════ */}
      <footer className="bg-linear-to-t from-[#0a0914] to-[#111023] font-sans antialiased">

        {/* Main footer grid */}
        <div className="mx-auto max-w-7xl px-6 pt-16 pb-10 lg:px-10 lg:pt-20">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1.4fr_repeat(4,_1fr)]">

            {/* Brand column */}
            <div>
              {/* Logo */}
              <div className="flex items-center gap-2">                
                <span className="font-serif text-xl font-semibold tracking-tight text-white">
                  DAS Formation
                </span>
              </div>

              <p className="mt-4 text-[14px] leading-relaxed text-white/45 max-w-[220px]">
                Nigeria's end-to-end corporate formation platform. CAC-accredited, independently
                operated since 2015.
              </p>

              {/* Contact details */}
              <div className="mt-6 space-y-2.5">
                <a
                  href="tel:+2348001234567"
                  className="flex items-center gap-2 text-[13px] text-white/45 transition-colors hover:text-white"
                >
                  <Phone size={13} className="text-blue-500" />
                  0800 123 4567
                </a>
                <a
                  href="mailto:hello@formation.ng"
                  className="flex items-center gap-2 text-[13px] text-white/45 transition-colors hover:text-white"
                >
                  <Mail size={13} className="text-blue-500" />
                  hello@dasformation.ng
                </a>
                <div className="flex items-start gap-2 text-[13px] text-white/45">
                  <MapPin size={13} className="mt-0.5 shrink-0 text-blue-500" />
                  14 Bourdillon Road, Abuja,<br />FCT, Nigeria
                </div>
              </div>

              {/* Social icons */}
              <div className="mt-7 flex items-center gap-2">
                {SOCIALS.map(({ icon: Icon, label, href }) => (
                  <a
                    key={label}
                    href={href}
                    aria-label={label}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/8 bg-white/5 text-white/35 transition-all hover:border-white/20 hover:bg-white/10 hover:text-white"
                  >
                    <Icon size={14} />
                  </a>
                ))}
              </div>
            </div>

            {/* Link columns */}
            {FOOTER_LINKS.map((col) => (
              <div key={col.heading}>
                <p className="mb-5 text-[11px] font-bold uppercase tracking-widest text-white/30">
                  {col.heading}
                </p>
                <ul className="space-y-3">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        className="text-[13px] text-white/50 transition-colors hover:text-white"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Divider */}
          <div className="mt-14 h-px bg-white/8" />

          {/* Bottom bar */}
          <div className="mt-7 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <p className="text-[12px] text-white/25">
              © {new Date().getFullYear()} Formation Corporate Services Ltd. RC 1234567.
              All rights reserved.
            </p>

            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {LEGAL_LINKS.map((label) => (
                <a
                  key={label}
                  href="#"
                  className="text-[12px] text-white/25 transition-colors hover:text-white/60"
                >
                  {label}
                </a>
              ))}
            </div>
          </div>

          {/* CAC disclaimer */}
          <p className="mt-5 text-[11px] leading-relaxed text-white/18">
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
