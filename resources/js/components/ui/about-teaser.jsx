import React from "react";
import { ArrowRight, Users, Award, MapPin } from "lucide-react";

/**
 * Formation — About Us Teaser (Homepage)
 * Cream bg (#F7F5F0) — sits naturally after the dark AboutUs full section.
 * Condensed: one headline · one paragraph · 3 stat pills · "Learn more" CTA
 * Photo left · copy right
 */

export default function AboutTeaser() {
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
                <h1 className="text-2xl relative block whitespace-nowrap py-5 px-7 font-semibold tracking-tight text-center md:text-start text-white">
                    Who We Are
                </h1>
            </div>

            {/* Floating stat card */}
            <div className="absolute -bottom-5 -right-3 flex items-center gap-3 rounded-2xl bg-white px-5 py-4 shadow-lg shadow-[#0A1F1C]/10 sm:-right-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#373461]/10">
                <Users size={18} className="text-[#373461]" />
              </span>
              <div className="leading-tight">
                <p className="font-serif text-xl font-bold text-[#0A1F1C]">5,200+</p>
                <p className="text-xs text-[#0A1F1C]/50">businesses formed</p>
              </div>
            </div>
          </div>

          {/* ── Right: copy ── */}
          <div className="pt-6 lg:pt-0">
            {/* Eyebrow */}
            {/* <div className="flex items-center gap-2 mb-4">
              <span className="h-px w-8 bg-[#373461]" />
              <span className="text-xs font-semibold uppercase tracking-widest text-[#373461]">
                Who we are
              </span>
            </div> */}

            <h2 className="font-serif text-3xl font-semibold leading-[1.15] tracking-tight text-[#0A1F1C] sm:text-4xl">
              Nigerian-built, Nigerian-operated — since 2015.
            </h2>

            <p className="mt-4 text-[16px] leading-relaxed text-[#0A1F1C]/65">
              DAS Formation was founded by lawyers and compliance professionals who saw capable
              Nigerian entrepreneurs losing momentum to avoidable bureaucratic friction.
              Nine years later, <span className="font-semibold">we've helped over 5,200 businesses get legally registered</span> get,
              properly addressed, and commercially ready — all in one place.
            </p>

            {/* 3 quick pills */}
            <div className="mt-6 flex flex-wrap gap-2.5">
              {[
                { icon: Award,  text: "CAC-accredited agent" },
                { icon: MapPin, text: "5 cities across Nigeria" },
                { icon: Users,  text: "Team of 30+ professionals" },
              ].map(({ icon: Icon, text }) => (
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
        <div className="mt-8 flex justify-start items-center lg:justify-center"> 
            <a href="/team" className="group flex items-center gap-2 rounded-full bg-blue-500 px-6 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-blue-500/30 transition-all hover:bg-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/20">
                Meet the team
                <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
            </a>
        </div>
      </div>

      <div className="h-px bg-gradient-to-r from-transparent via-[#0A1F1C]/10 to-transparent" />
    </section>
  );
}
