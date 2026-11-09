import { Head, usePage } from '@inertiajs/react';
import React, { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  Linkedin,
  Twitter,
  Users,
  Award,
  ShieldCheck,
  Globe2,
  Heart,
  Target,
  Lightbulb,
  Handshake,
  User,
} from "lucide-react";
import Header3 from '@/components/ui/header-3';
import SavingsImg from '../../assets/img/savings-bg.webp';
import ScrollMeter from '@/components/ui/scroll-meter';
import CTAFooter from '@/components/ui/cta-footer';

// Section content comes from the pages module (see Admin > Website
// Pages > About) rather than being hardcoded here. Icons are stored as
// plain strings since JSON can't hold a component reference — this maps
// that string back to the actual icon component.
const ICON_MAP = { ShieldCheck, Target, Heart, Lightbulb, User, Handshake, Award, Users, Globe2 };

/**
 * Formation — About Us Page
 * Palette: #373461 · #0A1F1C · #F7F5F0
 */

/* ─── Data ─────────────────────────────────────────────────────────────── */

const LEADERSHIP = [
  {
    initials: "AO", name: "Adewale Okafor", role: "Chief Executive Officer",
    color: "#373461",
    photo: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&h=500&q=80",
    bio: "Called to the Nigerian Bar in 2008 and spent eight years as a senior corporate counsel at Aluko & Oyebode before co-founding Formation. Adewale has personally overseen the incorporation of over 1,400 enterprises and sits on the CAC Stakeholders Advisory Panel.",
    linkedin: "#", twitter: "#",
  },
  {
    initials: "CN", name: "Chidinma Nwosu", role: "Head of Corporate Services",
    color: "#1A3A5C",
    photo: "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=400&h=500&q=80",
    bio: "A Fellow of the Institute of Chartered Secretaries and Administrators (ICSA), Chidinma built and led the SME formation desk at KPMG Nigeria before joining Formation. She oversees all CAC filings, post-incorporation compliance, and quality assurance.",
    linkedin: "#", twitter: "#",
  },
  {
    initials: "BL", name: "Babatunde Lawal", role: "Chief Technology Officer",
    color: "#7B2D8B",
    photo: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&h=500&q=80",
    bio: "An engineering graduate of the University of Lagos and former lead engineer at Paystack, Babatunde architected Formation's direct integration with CAC's e-filing portal — the first of its kind for a private filing agent in Nigeria.",
    linkedin: "#", twitter: "#",
  },
  {
    initials: "FA", name: "Fatima Aliyu", role: "Director of Client Advisory",
    color: "#B3401F",
    photo: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&h=500&q=80",
    bio: "A dual-qualified compliance officer (CAMS, CIPM), Fatima leads our advisory practice covering CAMA 2020 obligations, investor-readiness structuring, and regulatory risk management. She previously held roles at the Securities & Exchange Commission (SEC).",
    linkedin: "#", twitter: "#",
  },
  {
    initials: "EI", name: "Emeka Igwe", role: "Director of Brand & Creative",
    color: "#C07A16",
    photo: "https://images.unsplash.com/photo-1531427186611-ecfd6d936c79?auto=format&fit=crop&w=400&h=500&q=80",
    bio: "With over 12 years of brand identity experience across Lagos and London, Emeka leads Formation's creative studio — overseeing logo design, website delivery, and business collateral for every client who chooses our brand services.",
    linkedin: "#", twitter: "#",
  },
  {
    initials: "NK", name: "Ngozi Kalu", role: "Head of Operations",
    color: "#2D6A4F",
    photo: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=400&h=500&q=80",
    bio: "Ngozi manages Formation's pan-Nigeria operational infrastructure — including our registered address network, mail handling centres, and courier partnerships. She ensures every physical touchpoint of our service meets the standard our clients expect.",
    linkedin: "#", twitter: "#",
  },
];

// Fallback content, used only if this page hasn't been seeded/edited in
// the pages module yet (see PageContentSeeder / Admin > Website Pages).
const DEFAULT_VALUES = [
  {
    number: "01", icon: ShieldCheck, word: "Transparent Pricing",
    body: "All-inclusive pricing, no surprise charges, and real-time filing status at every stage. We believe the process of building a legitimate business should itself be conducted with total openness.",
  },
  {
    number: "02", icon: Target, word: "Faster Turnaround Times",
    body: "We hold ourselves to the same exacting compliance standards we uphold for clients. Zero shortcuts, zero workarounds — every filing we submit is reviewed by a qualified corporate services professional before it leaves our desk.",
  },
  {
    number: "03", icon: Heart, word: "Trusted Professional Partners",
    body: "We measure our success by the longevity of the enterprises we help build, not the volume of certificates we issue. Every client receives a named advisor who remains available throughout the life of their company.",
  },
  {
    number: "04", icon: Lightbulb, word: "Secure Document Management",
    body: "Incorporating a business in Nigeria should not require a law degree or a lawyer's budget. Our platform exists to make professional-grade corporate services available to every founder, at every stage, across every geopolitical zone.",
  },
  {
    number: "05", icon: User, word: "Dedicated Customer Support",
    body: "Incorporating a business in Nigeria should not require a law degree or a lawyer's budget. Our platform exists to make professional-grade corporate services available to every founder, at every stage, across every geopolitical zone.",
  },
  {
    number: "06", icon: Handshake, word: "End-to-end Business Solutions",
    body: "Incorporating a business in Nigeria should not require a law degree or a lawyer's budget. Our platform exists to make professional-grade corporate services available to every founder, at every stage, across every geopolitical zone.",
  },
];

/* ─── Scroll Reveal Hook ───────────────────────────────────────────────── */
function useScrollAnimation() {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return { ref, isVisible };
}

/* ─── Animated Scroll Wrapper ──────────────────────────────────────────── */
function AnimatedElement({ children, className = "", delay = 0, direction = "up" }) {
  const { ref, isVisible } = useScrollAnimation();

  let translateStyle = "translate-y-8";
  if (direction === "left") translateStyle = "-translate-x-8";
  if (direction === "right") translateStyle = "translate-x-8";
  if (direction === "none") translateStyle = "";

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        isVisible ? "opacity-100 translate-x-0 translate-y-0" : `opacity-0 ${translateStyle}`
      } ${className}`}
    >
      {children}
    </div>
  );
}

/* ─── Animated counter ─────────────────────────────────────────────────── */
function useCountUp(target, duration = 1800) {
  const [count, setCount] = useState(0);
  const [triggered, setTrig] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setTrig(true); obs.disconnect(); } },
      { threshold: 0.4 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!triggered) return;
    let start = null;
    const step = (ts) => {
      if (!start) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      setCount(Math.floor((1 - Math.pow(1 - p, 3)) * target));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [triggered, target, duration]);

  return { count, ref };
}

/* ─── Section divider ──────────────────────────────────────────────────── */
function Divider({ light }) {
  return (
    <div
      className="h-px bg-gradient-to-r from-transparent to-transparent"
      style={{ backgroundImage: `linear-gradient(to right, transparent, ${light ? "rgba(255,255,255,0.12)" : "rgba(10,31,28,0.10)"}, transparent)` }}
    />
  );
}

/* Fallback hero content, used only if this page hasn't been
   seeded/edited in the pages module yet (see PageContentSeeder /
   Admin > Website Pages > About). */
const DEFAULT_HERO = {
  title: "About DAS Formation",
  paragraphs: [
    "DasFormation is a technology-enabled business services platform that helps entrepreneurs, startups, SMEs, corporate organizations, and international investors start, run, and scale their businesses through one integrated digital experience.",
    "Our platform brings together trusted business services within a single digital ecosystem, enabling businesses to access professional solutions from incorporation to expansion through one secure dashboard. Whether you're registering your first business, protecting your intellectual property, setting up a virtual office, managing statutory compliance, or building your digital presence, DasFormation provides a seamless and efficient experience supported by experienced professionals and strategic partners.",
  ],
  stats: [
    { icon: "Award", text: "CAC-accredited agent since 2015" },
    { icon: "Users", text: "5,200+ businesses incorporated" },
    { icon: "Globe2", text: "Pan-Nigeria · 5 city offices" },
  ],
};

const DEFAULT_MISSION = {
  eyebrow: "Our mission",
  statement:
    "To simplify business formation and business operations by providing entrepreneurs and organizations with fast, reliable, technology-driven access to professional corporate services through one integrated platform.",
};

const DEFAULT_VISION = {
  eyebrow: "Our vision",
  statement:
    "To become Africa's leading digital business services marketplace, empowering businesses of every size with the tools, expertise, and partnerships needed to start, operate, and scale successfully.",
};

const DEFAULT_LIFE = {
  eyebrow: "Life at DAS Formation",
  title: "Technology Meets Professional Expertise",
  paragraphs: [
    "DasFormation combines intelligent workflow automation with experienced professionals to deliver faster turnaround times without compromising quality.",
    "Our technology streamlines client onboarding, document collection, application tracking, notifications, and service management.",
    "This hybrid approach enables us to provide businesses with efficient, transparent, and dependable service delivery.",
  ],
  perks: ["Hybrid working", "CPD funding", "Health coverage", "Annual retreat"],
  cta_text: "View open roles",
  cta_href: "/careers",
  photos: [
    { src: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=600&q=80", alt: "Formation team working together", tall: true },
    { src: "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=600&q=80", alt: "Formation Lagos office", tall: false },
    { src: "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=600&q=80", alt: "Client advisory meeting", tall: false },
    { src: "https://images.unsplash.com/photo-1556761175-4b46a572b786?auto=format&fit=crop&w=600&q=80", alt: "Formation team event", tall: true },
  ],
};

const DEFAULT_COMMITMENT = {
  eyebrow: "Our Commitment",
  title: "Every business deserves access to professional support regardless of its size or stage of growth.",
  intro: "That's why we're committed to delivering:",
};

/* ─── Main export ──────────────────────────────────────────────────────── */
export default function AboutPage() {
  const { sections } = usePage().props as any;

  const VALUES = sections?.values?.length
    ? sections.values.map((v) => ({ ...v, icon: ICON_MAP[v.icon] || ShieldCheck }))
    : DEFAULT_VALUES;

  const HERO = sections?.hero?.title ? sections.hero : DEFAULT_HERO;
  const heroStats = (HERO.stats?.length ? HERO.stats : DEFAULT_HERO.stats).map((s) => ({
    ...s,
    icon: ICON_MAP[s.icon] || Award,
  }));

  const MISSION = sections?.mission?.statement ? sections.mission : DEFAULT_MISSION;
  const VISION = sections?.vision?.statement ? sections.vision : DEFAULT_VISION;
  const LIFE = sections?.life?.title ? { ...DEFAULT_LIFE, ...sections.life } : DEFAULT_LIFE;
  const COMMITMENT = sections?.commitment?.title ? sections.commitment : DEFAULT_COMMITMENT;

  return (
    <>
      <Head title="About DAS Formation">
        <link rel="preconnect" href="https://fonts.bunny.net" />
        <link
          href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
          rel="stylesheet"
        />
      </Head>
      <div className="font-sans antialiased bg-white overflow-x-hidden">

        {/* ════════════════════════════════
            NAVIGATION
        ════════════════════════════════ */}
        <ScrollMeter containerRef={null} />
        <Header3 />

        {/* ════════════════════════════════
            PAGE HERO
        ════════════════════════════════ */}
        <section className="relative overflow-hidden -mt-12 bg-gradient-to-l from-[#262448] to-[#1c1a36] -skew-y-3 py-12 sm:py-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full opacity-[0.08]"
            style={{
              background:
                "radial-gradient(circle, transparent 0%, transparent 55%, #34325d 56%, #34325d 58%, transparent 59%)",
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
          <svg
            aria-hidden="true"
            viewBox="0 0 400 380"
            className="pointer-events-none absolute right-0 top-0 h-full w-1/2 opacity-[0.04] hidden md:block"
            fill="none"
          >
            <path
              d="M200 30 C240 20 290 40 320 80 C350 120 360 160 340 200 C320 240 290 260 260 280 C230 300 200 320 170 310 C140 300 110 280 90 250 C70 220 60 180 70 150 C80 120 100 90 130 70 C160 50 180 35 200 30Z"
              stroke="#34325d" strokeWidth="1.5" fill="none"
            />
            <circle cx="185" cy="200" r="4" fill="#34325d" />
            <circle cx="215" cy="160" r="3" fill="#34325d" />
            <circle cx="195" cy="230" r="3" fill="#34325d" />
          </svg>

          <div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-[500px] w-[500px] opacity-[0.06]"
            style={{ background: "radial-gradient(circle, #373461 0%, transparent 70%)" }} />

          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-16 sm:py-24 lg:px-10 lg:py-32 skew-y-3">
            <div className="max-w-4xl">
              <AnimatedElement direction="up">
                <h1 className="text-[1.75rem] sm:text-5xl lg:text-[4rem] leading-[1.15] sm:leading-[1.08] tracking-tight text-white font-bold sm:font-extralight">
                  {HERO.title}
                </h1>
              </AnimatedElement>

              {(HERO.paragraphs ?? []).map((p, i) => (
                <AnimatedElement key={i} delay={150 + i * 150} direction="up">
                  <p className="mt-3 sm:mt-6 text-[15px] sm:text-lg leading-relaxed text-white/70">
                    {p}
                  </p>
                </AnimatedElement>
              ))}

              <AnimatedElement delay={450} direction="up">
                <div className="mt-6 sm:mt-8 flex flex-wrap gap-4 sm:gap-6">
                  {heroStats.map(({ icon: Icon, text }) => (
                    <div key={text} className="flex items-center gap-2 text-xs sm:text-sm text-white/75">
                      <Icon size={16} className="text-white shrink-0" />
                      <span>{text}</span>
                    </div>
                  ))}
                </div>
              </AnimatedElement>
            </div>
          </div>
        </section>

        {/* ════════════════════════════════
            MISSION + VISION
        ════════════════════════════════ */}
        <section className="bg-white py-12 sm:py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 space-y-16 sm:space-y-24">
            
            {/* Mission Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center">
              <AnimatedElement direction="right" className="w-full">
                <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl shadow-xl shadow-[#0A1F1C]/10 max-w-lg mx-auto lg:max-w-none">
                  <img src={SavingsImg} alt="Savings background" className="w-full h-auto object-cover transform hover:scale-105 transition-transform duration-500" />
                </div>
              </AnimatedElement>

              <AnimatedElement direction="left" className="w-full">
                <div>
                  <div className="flex items-center mb-3 sm:mb-4 gap-2">
                    <span className="h-px w-8 bg-gray-300" />
                    <span className="text-xs font-semibold uppercase tracking-widest text-gray-400">{MISSION.eyebrow}</span>
                  </div>
                  <h2 className="font-serif text-xl sm:text-2xl lg:text-3xl leading-snug sm:leading-[1.2] tracking-tight text-[#0A1F1C] font-bold sm:font-semibold">
                    {MISSION.statement}
                  </h2>
                </div>
              </AnimatedElement>
            </div>

            {/* Vision Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center lg:flex-row-reverse">
              <AnimatedElement direction="left" className="w-full lg:order-2">
                <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl shadow-xl shadow-[#0A1F1C]/10 max-w-lg mx-auto lg:max-w-none">
                  <img src={SavingsImg} alt="Savings background" className="w-full h-auto object-cover transform hover:scale-105 transition-transform duration-500" />
                </div>
              </AnimatedElement>

              <AnimatedElement direction="right" className="w-full lg:order-1">
                <div>
                  <div className="flex items-center mb-3 sm:mb-4 gap-2">
                    <span className="h-px w-8 bg-gray-300" />
                    <span className="text-xs font-semibold uppercase tracking-widest text-gray-400">{VISION.eyebrow}</span>
                  </div>
                  <h2 className="font-serif text-xl sm:text-2xl lg:text-3xl leading-snug sm:leading-[1.2] tracking-tight text-[#0A1F1C] font-bold sm:font-semibold">
                    {VISION.statement}
                  </h2>
                </div>
              </AnimatedElement>
            </div>

          </div>
          <div className="mt-16 sm:mt-24">
            <Divider />
          </div>
        </section>

        {/* ════════════════════════════════
            LIFE AT DAS FORMATION
        ════════════════════════════════ */}
        <section className="bg-gray-50 py-12 sm:py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
              
              {/* Left: Text copy */}
              <AnimatedElement direction="right">
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <span className="h-px w-8 bg-gray-300" />
                    <span className="text-xs font-semibold uppercase tracking-widest text-gray-400">{LIFE.eyebrow}</span>
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl leading-snug sm:leading-[1.15] text-[#373461] font-bold sm:font-semibold">
                    {LIFE.title}
                  </h2>
                  {(LIFE.paragraphs ?? []).map((p, i) => (
                    <p key={i} className={`text-sm sm:text-base leading-relaxed text-[#373461]/70 ${i === 0 ? 'mt-4 sm:mt-5' : 'mt-3 sm:mt-4'}`}>
                      {p}
                    </p>
                  ))}

                  <div className="mt-6 sm:mt-8 flex flex-wrap gap-2.5 sm:gap-3">
                    {(LIFE.perks ?? []).map((perk) => (
                      <span key={perk} className="rounded-full border border-[#373461]/10 bg-white px-3.5 py-1.5 text-xs sm:text-sm font-medium text-[#373461]/80 shadow-xs">
                        {perk}
                      </span>
                    ))}
                  </div>

                  <a href={LIFE.cta_href || '/careers'} className="group mt-6 sm:mt-8 inline-flex items-center gap-2 rounded-full bg-[#373461] px-6 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-[#373461] transition-colors">
                    {LIFE.cta_text || 'View open roles'} <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                  </a>
                </div>
              </AnimatedElement>

              {/* Right: 2×2 photo grid */}
              <AnimatedElement direction="left">
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  {(LIFE.photos ?? []).map((img, i) => (
                    <div
                      key={i}
                      className="overflow-hidden rounded-xl sm:rounded-2xl shadow-xs"
                      style={{ gridRow: img.tall ? "span 2 / span 2" : undefined }}
                    >
                      <img
                        src={img.src}
                        alt={img.alt}
                        className="h-full w-full object-cover hover:scale-105 transition-transform duration-500 min-h-[140px] sm:min-h-[200px]"
                      />
                    </div>
                  ))}
                </div>
              </AnimatedElement>

            </div>
          </div>
          <div className="mt-16 sm:mt-24">
            <Divider />
          </div>
        </section>
        
        {/* ════════════════════════════════
            OUR COMMITMENT / VALUES
        ════════════════════════════════ */}
        <section className="bg-white py-12 sm:py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <AnimatedElement direction="up">
              <div className="flex items-center gap-2 mb-4">
                <span className="h-px w-8 bg-gray-300" />
                <span className="text-xs font-semibold uppercase tracking-widest text-gray-400">{COMMITMENT.eyebrow}</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl leading-snug sm:leading-[1.15] text-[#373461] max-w-4xl font-bold sm:font-semibold">
                {COMMITMENT.title}
              </h2>
              <p className="mt-4 sm:mt-5 text-sm sm:text-base leading-relaxed text-[#373461]/70">
                {COMMITMENT.intro}
              </p>
            </AnimatedElement>

            <div className="mt-8 sm:mt-12 grid grid-cols-1 gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {VALUES.map((v, i) => {
                const Icon = v.icon;
                return (
                  <AnimatedElement key={v.word} delay={i * 100} direction="up">
                    <div className="h-full rounded-2xl border border-[#0A1F1C]/10 bg-white p-5 sm:p-6 shadow-xs hover:shadow-md transition-shadow duration-300">
                      <div className="flex items-start justify-between">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#373461]/10">
                          <Icon size={18} className="text-[#34325d]" />
                        </span>
                        <span className="font-serif text-2xl sm:text-3xl font-bold text-[#0A1F1C]/10 select-none">{v.number}</span>
                      </div>
                      <p className="mt-4 font-serif text-base sm:text-lg font-semibold text-[#0A1F1C]">{v.word}</p>
                      <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#0A1F1C]/60">{v.body}</p>
                    </div>
                  </AnimatedElement>
                );
              })}
            </div> 
          </div>
          <div className="mt-16 sm:mt-24">
            <Divider />
          </div>
        </section>

      </div>

      <CTAFooter />
    </>
  );
}