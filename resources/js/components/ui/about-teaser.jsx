import React from "react";
import { ArrowRight, Users, Award, MapPin } from "lucide-react";

/**
 * Formation — About Us Teaser (Homepage)
 * Cream bg (#F7F5F0) — sits naturally after the dark AboutUs full section.
 * Condensed: one headline · one paragraph · 3 stat pills · "Learn more" CTA
 * Photo left · copy right
 */

// Pill icons are stored as plain strings since JSON can't hold a
// component reference — this maps that string back to the actual icon.
const PILL_ICON_MAP = { Award, MapPin, Users };

// Fallback pills, used only if this page hasn't been seeded/edited in
// the pages module yet (see PageContentSeeder / Admin > Website Pages
// > Home).
const DEFAULT_PILLS = [
  { icon: Award, text: "CAC-accredited agent" },
  { icon: MapPin, text: "5 cities across Nigeria" },
  { icon: Users, text: "Team of 30+ professionals" },
];

export default function AboutTeaser({ content = {} }) {
  const overlayTitle = content.overlayTitle ?? "Who We Are";
  const heading = content.heading ?? "Nigerian-built, Nigerian-operated — since 2015.";
  const body = content.body ?? "DAS Formation was founded by lawyers and compliance professionals who saw capable Nigerian entrepreneurs losing momentum to avoidable bureaucratic friction. Nine years later, we've helped over 5,200 businesses get legally registered get, properly addressed, and commercially ready — all in one place.";
  const statCard = content.statCard ?? { value: "5,200+", label: "businesses formed" };
  const pills = content.pills?.length
    ? content.pills.map((p) => ({ ...p, icon: PILL_ICON_MAP[p.icon] || Users }))
    : DEFAULT_PILLS;
  const cta = content.cta ?? { label: "Meet the team", href: "/team" };

  return (
    <section className="bg-white antialiased">
      <div className="h-px bg-linear-to-r from-transparent via-[#0A1F1C]/10 to-transparent" />

      <div className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-2 lg:gap-20">

          {/* ── Left: photo card ── */}
          <div className="relative">
            <div className="rounded-3xl h-72 w-full object-cover lg:h-80 bg-[url('https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=80')] bg-cover bg-center shadow-xl shadow-[#0A1F1C]/10 overflow-hidden">
              <div className="absolute inset-0 bg-linear-to-b from-[#373461] via-[#373461]/90 to-transparent rounded-3xl" />
              <img
                src=""
                alt="Formation team collaborating in Lagos office"
                className=""
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-10"
                style={{
                    background:
                    "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
                }}
                />
                <h1 className="text-xl sm:text-2xl relative block whitespace-nowrap py-5 px-7 font-semibold tracking-tight text-center md:text-start text-white">
                    {overlayTitle}
                </h1>
            </div>

            {/* Floating stat card */}
            <div className="absolute -bottom-5 -right-3 flex items-center gap-3 rounded-2xl bg-white px-5 py-4 shadow-lg shadow-[#0A1F1C]/10 sm:-right-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#373461]/10">
                <Users size={18} className="text-[#373461]" />
              </span>
              <div className="leading-tight">
                <p className="font-serif text-xl font-bold text-[#0A1F1C]">{statCard.value}</p>
                <p className="text-xs text-[#0A1F1C]/50">{statCard.label}</p>
              </div>
            </div>
          </div>

          {/* ── Right: copy ── */}
          <div className="pt-6 text-center lg:pt-0 lg:text-left">
            {/* Eyebrow */}
            {/* <div className="flex items-center gap-2 mb-4">
              <span className="h-px w-8 bg-[#373461]" />
              <span className="text-xs font-semibold uppercase tracking-widest text-[#373461]">
                Who we are
              </span>
            </div> */}

            <h2 className="font-serif text-[1.6rem] font-bold sm:font-semibold leading-[1.15] tracking-tight text-[#0A1F1C] sm:text-4xl">
              {heading}
            </h2>

            <p className="mt-3 text-[15px] leading-relaxed sm:mt-4 sm:text-[16px] text-[#0A1F1C]/65">
              {body}
            </p>

            {/* 3 quick pills */}
            <div className="mt-6 flex flex-wrap justify-center gap-2.5 lg:justify-start">
              {pills.map(({ icon: Icon, text }) => (
                <span
                  key={text}
                  className="flex items-center gap-1.5 rounded-full border border-[#0A1F1C]/10 bg-white px-3.5 py-1.5 text-[13px] font-medium text-[#0A1F1C]/70 shadow-sm"
                >
                  <Icon size={13} className="text-[#373461]" />
                  {text}
                </span>
              ))}
            </div>

            {/* CTA */}
            
          </div>
              
        </div>
        <div className="mt-8 flex items-center justify-center"> 
            <a href={cta.href} className="group flex items-center gap-2 rounded-full bg-blue-500 px-5 py-3 text-sm font-semibold text-white shadow-lg sm:px-6 sm:py-3.5 sm:text-[15px] shadow-blue-500/30 transition-all hover:bg-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/20">
                {cta.label}
                <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
            </a>
        </div>
      </div>

      <div className="h-px bg-gradient-to-r from-transparent via-[#0A1F1C]/10 to-transparent" />
    </section>
  );
}