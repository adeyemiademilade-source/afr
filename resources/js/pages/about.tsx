import { Head, Link, usePage } from '@inertiajs/react';

import React, { useState, useEffect, useRef } from "react";
import {
  ArrowRight, MapPin, Phone, Mail, Linkedin, Twitter,
  Users, Award, ShieldCheck, Globe2, Zap, Heart,
  TrendingUp, BookOpen, Star, ChevronDown, Menu, X,
  Building2, Clock, Target, Lightbulb,
  Handshake,
  User,
} from "lucide-react";
import Header3 from '@/components/ui/header-3';
import SavingsImg from '../../assets/img/savings-bg.jpg';
import ScrollMeter from '@/components/ui/scroll-meter';
import CTAFooter from '@/components/ui/cta-footer';

/**
 * Formation — About Us Page (Full)
 * Self-contained page component with nav, hero, story, team, offices, CTA.
 * Palette: #0B6E4F · #34325d · #0A1F1C · #F7F5F0
 */

/* ─── Data ─────────────────────────────────────────────────────────────── */

const LEADERSHIP = [
  {
    initials: "AO", name: "Adewale Okafor", role: "Chief Executive Officer",
    color: "#0B6E4F",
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

const MILESTONES = [
  {
    year: "2015", side: "left",
    title: "Formation is founded in Lagos",
    body: "Adewale Okafor and Chidinma Nwosu incorporate Formation Corporate Services Ltd from a shared office on Victoria Island. The company processes its first 50 business name registrations within three months, relying entirely on manual CAC visits and courier deliveries.",
  },
  {
    year: "2017", side: "right",
    title: "Team grows to 12 staff",
    body: "Sustained word-of-mouth demand drives Formation's first formal hiring round. The company establishes specialist desks for company secretarial work, client advisory, and document management — laying the structural foundations for scale.",
  },
  {
    year: "2018", side: "left",
    title: "Direct CAC e-filing integration",
    body: "Babatunde Lawal joins as CTO and leads a six-month engineering effort to connect directly to CAC's electronic filing infrastructure. Formation becomes one of the first private agents in Nigeria to offer real-time filing status and digital certificate delivery.",
  },
  {
    year: "2020", side: "right",
    title: "CAMA 2020 advisory launch",
    body: "Following the enactment of the Companies and Allied Matters Act 2020, Formation launches a dedicated compliance advisory service to help existing clients restructure, re-register, and meet new statutory requirements — at no additional charge for existing retainer clients.",
  },
  {
    year: "2021", side: "left",
    title: "Pan-Nigeria virtual address network",
    body: "Formation opens registered address facilities in Abuja (Maitama) and Port Harcourt (GRA Phase 2), complementing the existing Ikoyi hub. The virtual address service — including same-day mail scanning — launches to over 300 clients in its first quarter.",
  },
  {
    year: "2023", side: "right",
    title: "Brand & creative studio opens",
    body: "Emeka Igwe joins as Director of Brand & Creative. Formation formally launches its logo design, website development, and business brochure services — becoming the first Nigerian corporate formation agent to offer end-to-end commercial launch capabilities under one roof.",
  },
  {
    year: "2024", side: "left",
    title: "5,000th incorporation milestone",
    body: "Formation registers its 5,000th business entity — a milestone marked with the publication of our inaugural State of Nigerian Business Formation report, drawing on anonymised data from nine years of CAC filings across every sector and geopolitical zone.",
  },
];

const STATS = [
  { value: 5200, suffix: "+", label: "Businesses incorporated" },
  { value: 9,    suffix: "",  label: "Years of CAC expertise" },
  { value: 98,   suffix: "%", label: "Client satisfaction rate" },
  { value: 30,   suffix: "+", label: "Professionals on our team" },
  { value: 5,    suffix: "",  label: "Cities with offices" },
  { value: 48,   suffix: "h", label: "Avg. name registration time" },
];

const VALUES = [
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

const OFFICES = [
  {
    city: "Lagos", flag: "🏙️",
    address: "14 Bourdillon Road, Ikoyi, Lagos State",
    phone: "+234 1 291 0000",
    email: "lagos@formation.ng",
    hours: "Monday – Friday, 8:00am – 6:00pm WAT",
    color: "#0B6E4F",
  },
  {
    city: "Abuja", flag: "🏛️",
    address: "Plot 1234, Aguiyi Ironsi Street, Maitama, FCT",
    phone: "+234 9 876 5432",
    email: "abuja@formation.ng",
    hours: "Monday – Friday, 8:00am – 6:00pm WAT",
    color: "#1A3A5C",
  },
  {
    city: "Port Harcourt", flag: "⚓",
    address: "3 Stadium Road, GRA Phase 2, Rivers State",
    phone: "+234 84 321 0000",
    email: "ph@formation.ng",
    hours: "Monday – Friday, 8:00am – 5:00pm WAT",
    color: "#7B2D8B",
  },
];

const PRESS = [
  { pub: "BusinessDay", quote: "Formation has quietly become the infrastructure layer beneath Nigeria's startup economy.", date: "March 2024" },
  { pub: "TechCabal",   quote: "The Lagos-based platform is making business registration feel almost effortless.",        date: "January 2024" },
  { pub: "Nairametrics", quote: "A rare example of a Nigerian fintech-adjacent firm that has solved a genuinely painful institutional problem.", date: "October 2023" },
];

const ACCREDITATIONS = ["CAC", "FIRS", "NDPC", "SEC", "NBA", "ICSA"];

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

function StatCard({ stat }) {
  const { count, ref } = useCountUp(stat.value);
  return (
    <div ref={ref} className="flex flex-col items-center justify-center rounded-2xl border border-gray-200 bg-transparent p-8 text-center">
      <p className="font-serif text-4xl font-bold text-[#0A1F1C] lg:text-5xl">
        {count.toLocaleString()}
        <span className="text-[#0B6E4F]">{stat.suffix}</span>
      </p>
      <p className="mt-2 text-sm text-[#0A1F1C]/50">{stat.label}</p>
    </div>
  );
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

/* ─── Team card ────────────────────────────────────────────────────────── */
function TeamCard({ member }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <div
      className="group relative cursor-pointer"
      style={{ perspective: "1000px" }}
      onMouseEnter={() => setFlipped(true)}
      onMouseLeave={() => setFlipped(false)}
    >
      <div
        className="relative transition-all duration-500"
        style={{
          transformStyle: "preserve-3d",
          transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
          minHeight: "320px",
        }}
      >
        {/* Front */}
        <div
          className="absolute inset-0 flex flex-col overflow-hidden rounded-2xl border border-white/8 bg-white/5"
          style={{ backfaceVisibility: "hidden" }}
        >
          {/* Photo */}
          <div className="relative h-68 w-fit overflow-hidden">
            <img
              src={member.photo}
              alt={member.name}
              className="h-full w-auto object-contain transition-transform duration-500 group-hover:scale-105"
            />
            {/* Gradient overlay for legibility */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{ background: `linear-gradient(to top, ${member.color}E6 0%, transparent 55%)` }}
            />
            {/* Social icons over photo */}
            <div className="absolute right-3 top-3 flex gap-1.5">
              <a href={member.linkedin} aria-label="LinkedIn"
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/30 text-white/70 backdrop-blur-sm hover:bg-black/50 hover:text-white transition-colors">
                <Linkedin size={12} />
              </a>
              <a href={member.twitter} aria-label="X"
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/30 text-white/70 backdrop-blur-sm hover:bg-black/50 hover:text-white transition-colors">
                <Twitter size={12} />
              </a>
            </div>
            {/* Initials chip, bottom-left over the gradient */}
            <div
              className="absolute bottom-3 left-3 flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-bold text-white shadow-md"
              style={{ background: member.color }}
            >
              {member.initials}
            </div>
          </div>

          {/* Name + role */}
          <div className="flex flex-1 flex-col p-5">
            <p className="font-serif text-lg font-semibold text-white">{member.name}</p>
            <p className="mt-0.5 text-[12px] font-medium uppercase tracking-wide text-white/40">{member.role}</p>
            <p className="mt-auto pt-3 text-[11px] text-white/30 italic">Hover to read bio →</p>
          </div>
        </div>

        {/* Back */}
        <div
          className="absolute inset-0 flex flex-col rounded-2xl p-6"
          style={{
            backfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
            background: member.color,
          }}
        >
          <div className="flex items-center gap-3">
            <img
              src={member.photo}
              alt={member.name}
              className="h-12 w-12 shrink-0 rounded-xl object-cover ring-2 ring-white/25"
            />
            <div>
              <p className="font-serif text-base font-semibold text-white">{member.name}</p>
              <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-white/60">{member.role}</p>
            </div>
          </div>
          <p className="mt-3 flex-1 text-[13px] leading-relaxed text-white/80">{member.bio}</p>
          <div className="mt-4 flex gap-2 border-t border-white/15 pt-3">
            <a href={member.linkedin} aria-label="LinkedIn"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25 transition-colors">
              <Linkedin size={12} />
            </a>
            <a href={member.twitter} aria-label="X"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25 transition-colors">
              <Twitter size={12} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Main export ──────────────────────────────────────────────────────── */
export default function AboutPage() {
  const [mobileMenu, setMobileMenu] = useState(false);

  return (
    <>
        <Head title="About DAS Formation">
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

      {/* ════════════════════════════════
          NAVIGATION (consistent with site)
      ════════════════════════════════ */}
      <ScrollMeter containerRef={null} />
      <Header3 />
      

      {/* ════════════════════════════════
          PAGE HERO
      ════════════════════════════════ */}
      <section className="relative overflow-hidden -mt-12 bg-linear-to-l from-[#262448] to-[#1c1a36] -skew-y-3 ">
        {/* Decorative map outline of Nigeria — simplified SVG */}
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
          className="pointer-events-none absolute right-0 top-0 h-full w-1/2 opacity-[0.04]"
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
        {/* Radial glow */}
        <div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-[500px] w-[500px] opacity-[0.06]"
          style={{ background: "radial-gradient(circle, #0B6E4F 0%, transparent 70%)" }} />

        <div className="relative z-10 mx-auto max-w-7xl px-6 py-24 lg:px-10 lg:py-32 skew-y-3">
          <div className="max-w-4xl">
            {/* <div className="flex items-center gap-3 mb-6">
              <span className="h-px w-10 bg-[#34325d]/60" />
              <span className="text-xs font-semibold uppercase tracking-widest text-[#34325d]">About Formation</span>
            </div> */}
            <h1 className="font-extralight text-[3rem] leading-[1.08] tracking-tight text-white sm:text-6xl lg:text-[4rem]">
              <span className="font-bold">About</span> DAS Formation
            </h1>      
            <p className="mt-6 max-w-4xl text-[18px] leading-relaxed text-white/60">
              DasFormation is a technology-enabled business services platform that helps entrepreneurs, startups, SMEs, corporate organizations, and international investors start, run, and scale their businesses through one integrated digital experience.
            </p>      
            <p className="mt-6 max-w-4xl text-[18px] leading-relaxed text-white/60">
              Our platform brings together trusted business services within a single digital ecosystem, enabling businesses to access professional solutions from incorporation to expansion through one secure dashboard. Whether you're registering your first business, protecting your intellectual property, setting up a virtual office, managing statutory compliance, or building your digital presence, DasFormation provides a seamless and efficient experience supported by experienced professionals and strategic partners.
            </p>      
            <div className="mt-7 flex flex-wrap gap-6">
              {[
                { icon: Award, text: "CAC-accredited agent since 2015" },
                { icon: Users, text: "5,200+ businesses incorporated" },
                { icon: Globe2, text: "Pan-Nigeria · 5 city offices" },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-center gap-2 text-[14px] text-white/55">
                  <Icon size={15} className="text-white" />
                  {text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════
          MISSION + VALUES
      ════════════════════════════════ */}
      <section className="bg-white">
              
        <div className="mx-auto max-w-7xl px-6 py-20 lg:px-10 lg:py-24">
          <div className="group flex gap-6 lg:gap-14 relative">
            <div className="w-full lg:w-1/2">
                <img src={SavingsImg} alt="Savings background" className="max-w-1/2 group-hover:-skew-y-1 shadow-2xl shadow-[#0A1F1C]/20 -skew-y-3 rounded-3xl -mt-10 z-30 absolute transition-transform duration-300" />
            </div>
            {/* Mission */}
            <div className="grid grid-cols-1 w-full lg:w-1/2 gap-10 lg:grid-cols-1 lg:gap-20">
                <div>
                    <div className="flex items-center mb-4 gap-2">
                        <span className="h-px w-8 bg-gray-300" />
                        <span className="text-xs font-semibold uppercase tracking-widest text-gray-300">Our mission</span>
                    </div>
                    <h2 className="font-serif text-lg font-semibold leading-[1.2] tracking-tight text-[#0A1F1C] sm:text-2xl">
                        To simplify business formation and business operations by providing entrepreneurs and organizations with fast, reliable, technology-driven access to professional corporate services through one integrated platform.
                    </h2>
                </div>
                
            </div>
          </div>
          <div className="group flex gap-6 lg:gap-14 flex-row-reverse relative">
            <div className="w-full lg:w-1/2">
                <img src={SavingsImg} alt="Savings background" className="max-w-1/2 group-hover:-skew-y-1 shadow-2xl shadow-[#0A1F1C]/20 -skew-y-3 rounded-3xl mt-10 z-30 absolute transition-transform duration-300" />
            </div>
            {/* Vision */}
            <div className="grid grid-cols-1 w-full lg:w-1/2 gap-10 mt-60 lg:grid-cols-1 lg:gap-20">
                <div>
                    <div className="flex items-center mb-4 gap-2">
                        <span className="h-px w-8 bg-gray-300" />
                        <span className="text-xs font-semibold uppercase tracking-widest text-gray-300">Our vision</span>
                    </div>
                    <h2 className="font-serif text-lg font-semibold leading-[1.2] tracking-tight text-[#0A1F1C] sm:text-2xl">
                        To become Africa's leading digital business services marketplace, empowering businesses of every size with the tools, expertise, and partnerships needed to start, operate, and scale successfully.
                    </h2>
                </div>
                
            </div>
          </div>

          {/* <div className="mt-16 text-center max-w-4xl mx-auto">
            <div className="flex flex-col justify-center gap-4">
                <p className="text-[16px] leading-relaxed text-[#0A1F1C]/65">
                    Nigeria has one of the most dynamic entrepreneurial populations on earth. It also has one of the most complex business registration environments — a system characterised by manual processes, opaque timelines, and intermediaries who profit from the confusion they perpetuate.
                </p>
                <p className="text-[16px] leading-relaxed text-[#0A1F1C]/65">
                    Formation was founded to change that. Not by lobbying for regulatory reform, but by building the infrastructure layer that makes the existing system work — reliably, transparently, and affordably — for every founder who engages us.
                </p>
            </div>
          </div> */}

          {/* Values grid */}
          
        </div>
        <Divider />
      </section>
      <section className="bg-gray-50">
        <Divider />
        <div className="mx-auto max-w-7xl px-6 py-20 lg:px-10 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
            {/* Left: copy */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <span className="h-px w-8 bg-gray-300" />
                <span className="text-xs font-semibold uppercase tracking-widest text-gray-300">Life at DAS Formation</span>
              </div>
              <h2 className="font-serif text-3xl font-semibold leading-[1.15] text-[#373461] sm:text-4xl">
                Technology Meets Professional Expertise
              </h2>
              <p className="mt-5 text-[16px] leading-relaxed text-[#373461]/65">
                DasFormation combines intelligent workflow automation with experienced professionals to deliver faster turnaround times without compromising quality.
              </p>
              <p className="mt-4 text-[16px] leading-relaxed text-[#373461]/65">
                Our technology streamlines client onboarding, document collection, application tracking, notifications, and service management.
              </p>
              <p className="mt-4 text-[16px] leading-relaxed text-[#373461]/65">
                This hybrid approach enables us to provide businesses with efficient, transparent, and dependable service delivery.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                {["Hybrid working", "CPD funding", "Health coverage", "Annual retreat"].map((perk) => (
                  <span key={perk} className="rounded-full border border-[#373461]/10 bg-white px-4 py-1.5 text-[13px] font-medium text-[#373461]/70 shadow-sm">
                    {perk}
                  </span>
                ))}
              </div>
              <a href="#" className="group mt-8 inline-flex items-center gap-2 rounded-full bg-[#373461] px-6 py-3 text-[14px] font-semibold text-white hover:bg-[#0B6E4F] transition-colors">
                View open roles <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
              </a>
            </div>

            {/* Right: 2×2 photo grid */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { src: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=600&q=80", alt: "Formation team working together", tall: true },
                { src: "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=600&q=80", alt: "Formation Lagos office", tall: false },
                { src: "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=600&q=80", alt: "Client advisory meeting", tall: false },
                { src: "https://images.unsplash.com/photo-1556761175-4b46a572b786?auto=format&fit=crop&w=600&q=80", alt: "Formation team event", tall: true },
              ].map((img, i) => (
                <div
                  key={i}
                  className="overflow-hidden rounded-2xl"
                  style={{ gridRow: img.tall ? "span 2 / span 2" : undefined }}
                >
                  <img
                    src={img.src}
                    alt={img.alt}
                    className="h-full w-full object-cover"
                    style={{ minHeight: img.tall ? "280px" : "130px" }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
        <Divider />
      </section>
      
      <section className="bg-white">
        <Divider />
        <div className="mx-auto max-w-7xl px-6 py-20 lg:px-10 lg:py-24">
          <div className="flex items-center gap-2 mb-4">
            <span className="h-px w-8 bg-gray-300" />
            <span className="text-xs font-semibold uppercase tracking-widest text-gray-300">Our Commitment</span>
          </div>
          <h2 className="font-serif text-3xl font-semibold leading-[1.15] text-[#373461] sm:text-4xl">
            Every business deserves access to professional support regardless of its size or stage of growth.
          </h2>
          <p className="mt-5 text-[16px] leading-relaxed text-[#373461]/65">
            That's why we're committed to delivering:
          </p>
          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((v) => {
              const Icon = v.icon;
              return (
                <div key={v.word} className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-6 shadow-sm">
                  <div className="flex items-start justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B6E4F]/8">
                      <Icon size={18} className="text-[#34325d]" />
                    </span>
                    <span className="font-serif text-3xl font-bold text-[#0A1F1C]/6 select-none">{v.number}</span>
                  </div>
                  <p className="mt-4 font-serif text-lg font-semibold text-[#0A1F1C]">{v.word}</p>
                  {/* <p className="mt-2 text-[13px] leading-relaxed text-[#0A1F1C]/60">{v.body}</p> */}
                </div>
              );
            })}
          </div> 
        </div>
        <Divider />
      </section>

      
      

      
    </div>
    <CTAFooter />

    </>
    
  );
}
