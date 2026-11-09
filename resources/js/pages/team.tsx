import { withDefaults } from "@/lib/section-content";
import React, { useState, useEffect, useRef } from "react";
import {
  X, Linkedin, Twitter, Mail, MapPin, Phone,
  ArrowRight, Menu, Users, Award, Globe2, ChevronRight,
} from "lucide-react";
import ScrollMeter from "@/components/ui/scroll-meter";
import { Head, usePage } from "@inertiajs/react";
import Header3 from "@/components/ui/header-3";
import CTAFooter from "@/components/ui/cta-footer";

import Oworu from "../../assets/img/sola-oworu.jpeg";
import Adaeze from "../../assets/img/adaeza-onu.jpeg";
import Mene from "../../assets/img/mene-ruth.jpeg";
import Bukky from "../../assets/img/bukola-o.jpeg";
import ImgPlaceholder from "../../assets/img/img-placeholder.jpg";

/* ══════════════════════════════════════════════════════════
   SCROLL REVEAL HOOK
══════════════════════════════════════════════════════════ */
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

/* ══════════════════════════════════════════════════════════
   TEAM DATA — fallback content, used only if this page hasn't
   been seeded/edited in the pages module yet (see
   PageContentSeeder / Admin > Website Pages > Team).
══════════════════════════════════════════════════════════ */
const DEFAULT_DEPARTMENTS = ["All", "Leadership", "Corporate Services", "Technology", "Creative", "Operations", "Advisory"];

const DEFAULT_TEAM = [
  {
    id: 1,
    name: "Dr. Oyesola Oworu",
    role: "Group Managing Director (GMD), DAS Group",
    department: "Leadership",
    initials: "SO",
    color: "#373461",
    photo: Oworu,
    location: "Abuja, Nigeria",
    email: "sola.oworu@dasformation.com",
    linkedin: "#",
    twitter: "#",
    shortBio: "Co-founder and CEO. 15+ years in Nigerian corporate law and CAC regulatory affairs.",
    fullBio: `Dr. Oyesola Oworu is an analytical corporate leader and management consultant with over two decades of experience driving organizational transformation and digital economy initiatives across the public and private sectors. He holds a Doctorate degree in Business Administration specializing in Strategic Management, alongside a Master of Business Administration (MBA) and a Master of Science in Environmental Resource Planning. As the Group Managing Director, he is responsible for leading long-term corporate strategy, managing overall business development pipelines, and overseeing the operational governance of the group.

Dr. Oworu possesses a distinguished track record of advising executive boards in Nigeria and the United Kingdom on high-impact business decisions and process optimization. His leadership spans roles as Lead Consultant for ECAM Global Services, President of AFRITEX, and Lead Consultant for DAS Consultants UK, where he has successfully guided numerous entities through operational scaling and large-scale project execution. A member of the Chartered Management Institute (UK), he combines deep strategic insights with practical regulatory expertise to drive sustained organizational growth.`,
    credentials: ["LLB (First Class), UNILAG", "LLM, London School of Economics", "Nigerian Bar Association — Member", "CAC Stakeholders Advisory Panel"],
  },
  {
    id: 2,
    name: "Olubukola Olorunfemi",
    role: "General Manager, DAS Group",
    department: "Leadership",
    initials: "OO",
    color: "#373461",
    photo: Bukky,
    location: "Abuja, Nigeria",
    email: "olubukola@dasformation.com",
    linkedin: "#",
    twitter: "#",
    shortBio: "Olubukola Olorunfemi is a proactive and goal-oriented executive with extensive experience in strategic planning, business optimization, and corporate operations management.",
    fullBio: `Olubukola Olorunfemi is a proactive and goal-oriented executive with extensive experience in strategic planning, business optimization, and corporate operations management. She holds a Master's degree in Environmental Sustainability Management and is currently pursuing a Ph.D. in Environmental Resource Management. Since joining DAS Group, she has risen from Administrative Manager and Executive Assistant to General Manager, where she currently oversees daily operations, implements corporate strategic plans, manages multi-million naira budgets, and builds high-leverage institutional partnerships.

Olubukola brings deep technical expertise in project management, contract negotiation, and compliance auditing, supported by certifications in Operations Management and Health, Safety, and Environment (HSE) principles. She has a proven track record of coordinating complex, large-scale federal projects and national summits in collaboration with various ministries and international research centers. Working closely with the GMD, she ensures the flawless delivery of cross-sector projects while maintaining strict adherence to corporate policies and industry regulations.`,
    credentials: ["FCIS — Fellow, Institute of Chartered Secretaries", "MSc Corporate Governance, UNILAG", "CIPM Member", "7 years, KPMG Nigeria"],
  },
  {
    id: 3,
    name: "Adaeze Precious Onu",
    role: "Chief Operating Officer (COO), DAS Group",
    department: "Technology",
    initials: "AO",
    color: "#373461",
    photo: Adaeze,
    location: "Lagos, Nigeria",
    email: "adaeze.onu@dasformation.com",
    linkedin: "#",
    twitter: "#",
    shortBio: "Adaeze Precious Onu is a qualified Solicitor and corporate compliance professional with experience in corporate, commercial, human rights, and data protection law.",
    fullBio: `Adaeze Precious Onu is a qualified Solicitor and corporate compliance professional with experience in corporate, commercial, human rights, and data protection law. She has developed strong expertise in legal drafting, contract negotiation, regulatory compliance, and corporate governance, supporting organisations in managing legal risk and ensuring adherence to applicable laws.

She currently serves as Solicitor and Data Protection Officer at DAS Group Ltd, where she provides legal advisory services, oversees compliance frameworks, and manages data protection obligations in line with relevant legislation. She has also worked across legal and programmatic roles, including corporate advisory, human rights advocacy, and organisational compliance, where she has led audits, developed policies, and supported capacity-building initiatives. Her practice is driven by a commitment to integrity, accountability, and effective legal solutions.`,
    credentials: ["LLB (First Class), UNILAG", "LLM, London School of Economics", "Nigerian Bar Association — Member", "CAC Stakeholders Advisory Panel"],
  },
  {
    id: 4,
    name: "Oghenemine Ruth Okotie",
    role: "Director of Client Advisory",
    department: "Advisory",
    initials: "OR",
    color: "#373461",
    photo: Mene,
    location: "Abuja, Nigeria",
    email: "oghene.ruth@dasformation.com",
    linkedin: "#",
    twitter: "#",
    shortBio: "Oghenemine Ruth Okotie is a results-driven legal practitioner and corporate administrator specializing in contract management, regulatory asset protection, and corporate procurement strategy.",
    fullBio: `Oghenemine Ruth Okotie is a results-driven legal practitioner and corporate administrator specializing in contract management, regulatory asset protection, and corporate procurement strategy. 

She holds a Bachelor of Laws (L.L.B), was formally called to the Nigerian Bar, and is a certified member of the Institute of Chartered Mediators and Conciliators (AICMC). Ruth brings a wealth of expertise in handling complex corporate workflows, conducting deep legal research, and ensuring absolute alignment with regulatory frameworks.`,
    credentials: ["CAMS — Certified Anti-Money Laundering Specialist", "LLB, Ahmadu Bello University", "MSc Financial Crime Compliance, Manchester", "Former SEC Nigeria"],
  },
  {
    id: 5,
    name: "Emeka Igwe",
    role: "Director of Brand & Creative",
    department: "Creative",
    initials: "EI",
    color: "#373461",
    photo: ImgPlaceholder,
    location: "Lagos, Nigeria",
    email: "emeka@formation.ng",
    linkedin: "#",
    twitter: "#",
    shortBio: "12 years in brand identity across Lagos and London. Leads Formation's creative studio.",
    fullBio: `Emeka Igwe is a brand identity designer and creative director with over 12 years of experience building visual identity systems for businesses across Nigeria, the UK, and continental Africa. Before joining Formation, he led the brand and design team at a boutique creative agency in London for five years, working with clients including a Pan-African development finance institution, a Nigerian fintech unicorn, and several luxury consumer brands.

He joined Formation in 2023 to build the company's creative studio from the ground up — and within 18 months had assembled a team of six designers, two web developers, and a copywriter, collectively delivering over 200 brand identity projects and 80 business websites for Formation clients.`,
    credentials: ["BA Graphic Design, Coventry University", "Chartered Society of Designers — Member", "African Design Awards — Finalist 2024", "5 years, London brand agency"],
  },
  {
    id: 6,
    name: "Ngozi Kalu",
    role: "Head of Operations",
    department: "Operations",
    initials: "NK",
    color: "#373461",
    photo: ImgPlaceholder,
    location: "Lagos, Nigeria",
    email: "ngozi@formation.ng",
    linkedin: "#",
    twitter: "#",
    shortBio: "Manages Formation's pan-Nigeria operational infrastructure across all five offices.",
    fullBio: `Ngozi Kalu joined Formation in 2017 as an Operations Coordinator and has grown with the company to become its Head of Operations — a role that encompasses oversight of Formation's registered address network, mail handling centres, coworking facilities, courier partnerships, and the company's five-city office infrastructure.`,
    credentials: ["BSc Business Management, University of Benin", "PGD Operations Management, Lagos Business School", "CILT Nigeria — Member", "7 years at Formation"],
  },
  {
    id: 7,
    name: "Tochukwu Eze",
    role: "Senior Corporate Secretary",
    department: "Corporate Services",
    initials: "TE",
    color: "#373461",
    photo: ImgPlaceholder,
    location: "Lagos, Nigeria",
    email: "tochukwu@formation.ng",
    linkedin: "#",
    twitter: "#",
    shortBio: "Corporate secretary specialising in complex company incorporations and post-incorporation filings.",
    fullBio: `Tochukwu Eze is one of Formation's most experienced corporate secretaries, having joined the company in 2019 after four years at a mid-tier Lagos law firm where he specialised in corporate and commercial transactions. He holds an LLB from the University of Ibadan and is an Associate of the Institute of Chartered Secretaries and Administrators (ACIS).`,
    credentials: ["LLB, University of Ibadan", "ACIS — Associate, ICSA", "4 years, Lagos commercial law firm"],
  },
  {
    id: 8,
    name: "Aisha Musa",
    role: "Compliance Officer",
    department: "Corporate Services",
    initials: "AM",
    color: "#373461",
    photo: ImgPlaceholder,
    location: "Abuja, Nigeria",
    email: "aisha@formation.ng",
    linkedin: "#",
    twitter: "#",
    shortBio: "Compliance officer managing annual returns, CAMA audits, and regulatory change monitoring.",
    fullBio: `Aisha Musa joined Formation's Abuja office in 2021, bringing five years of compliance experience from the regulatory affairs team of a Pan-African commercial bank. She holds a BSc in Accounting from the University of Abuja and is a Certified Compliance and Ethics Professional (CCEP).`,
    credentials: ["BSc Accounting, University of Abuja", "CCEP — Certified Compliance & Ethics Professional", "5 years, Pan-African commercial bank"],
  },
];

/* ══════════════════════════════════════════════════════════
   BIO MODAL
══════════════════════════════════════════════════════════ */
function BioModal({ member, onClose }) {
  const { sections } = usePage().props as any;
  const biographyLabel = withDefaults({ biographyLabel: "Biography" }, sections?.labels).biographyLabel;
  const overlayRef = useRef(null);

  useEffect(() => {
    function handler(e) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", handler);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  function handleOverlayClick(e) {
    if (e.target === overlayRef.current) onClose();
  }

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6 animate-fadeIn"
      style={{ background: "rgba(10,31,28,0.75)", backdropFilter: "blur(6px)" }}
    >
      <div
        className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl sm:rounded-3xl bg-white shadow-2xl transition-all"
        style={{ boxShadow: "0 32px 80px rgba(10,31,28,0.3)" }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close bio"
          className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/20 text-white backdrop-blur-sm transition-all hover:bg-black/40"
        >
          <X size={18} />
        </button>

        {/* Header band */}
        <div
          className="relative overflow-hidden rounded-t-2xl sm:rounded-t-3xl p-6 sm:p-8"
          style={{ background: member.color }}
        >
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-10"
            style={{ background: "radial-gradient(circle, transparent 55%, #fff 56%, #fff 58%, transparent 59%)" }} />

          <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-5">
            {/* Circular photo */}
            <div className="shrink-0">
              <div
                className="h-24 w-24 sm:h-28 sm:w-28 overflow-hidden rounded-full ring-4 ring-white/30 shadow-xl"
                style={{ background: member.color }}
              >
                <img
                  src={member.photo}
                  alt={member.name}
                  className="h-full w-full object-cover"
                  onError={(e) => { e.target.style.display = "none"; }}
                />
              </div>
            </div>

            {/* Name + role */}
            <div className="pt-1 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-white/60 mb-1">
                {member.department}
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl text-white leading-tight font-bold sm:font-semibold">
                {member.name}
              </h2>
              <p className="mt-1 text-sm sm:text-base text-white/80">{member.role}</p>
              
              <div className="mt-4 flex flex-wrap justify-center sm:justify-start gap-3 text-white/70">
                <span className="flex items-center gap-1.5 text-xs">
                  <MapPin size={13} /> {member.location}
                </span>
                <a href={`mailto:${member.email}`} className="flex items-center gap-1.5 text-xs hover:text-white transition-colors">
                  <Mail size={13} /> {member.email}
                </a>
              </div>

              {/* Social */}
              <div className="mt-4 flex justify-center sm:justify-start gap-2">
                <a href={member.linkedin} aria-label="LinkedIn"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white/80 hover:bg-white/25 hover:text-white transition-colors">
                  <Linkedin size={14} />
                </a>
                <a href={member.twitter} aria-label="X / Twitter"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white/80 hover:bg-white/25 hover:text-white transition-colors">
                  <Twitter size={14} />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8">
          {/* Full bio */}
          <div className="mb-6">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/40">{biographyLabel}</p>
            <div className="space-y-3">
              {member.fullBio.split("\n\n").map((para, i) => (
                <p key={i} className="text-sm leading-relaxed text-[#0A1F1C]/75">{para}</p>
              ))}
            </div>
          </div>

          {/* Credentials */}
          {member.credentials && (
            <div className="rounded-xl border border-[#0A1F1C]/10 bg-[#F7F5F0] p-4 sm:p-5">
              <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/40">Credentials</p>
              <ul className="space-y-2">
                {member.credentials.map((c) => (
                  <li key={c} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#0A1F1C]/75">
                    <Award size={14} className="mt-0.5 shrink-0" style={{ color: member.color }} />
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Contact CTA */}
          <a
            href={`mailto:${member.email}`}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-white transition-all hover:opacity-90 active:scale-[0.98]"
            style={{ background: member.color }}
          >
            <Mail size={16} /> Email {member.name.split(" ")[0]}
          </a>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   TEAM MEMBER CARD
══════════════════════════════════════════════════════════ */
function TeamCard({ member, onClick, index }) {
  return (
    <button
      onClick={onClick}
      style={{ transitionDelay: `${(index % 4) * 100}ms` }}
      className="reveal-on-scroll group flex flex-col items-center rounded-3xl border border-[#0A1F1C]/10 bg-white p-5 sm:p-6 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-[#0A1F1C]/10 hover:border-[#0A1F1C]/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#373461]"
    >
      {/* Circular photo */}
      <div className="relative mb-4 flex justify-center w-full">
        <div className="relative h-36 w-36 sm:h-44 sm:w-44 overflow-hidden rounded-full transition-transform duration-300 group-hover:scale-105">
          <img
            src={member.photo}
            alt={member.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
            style={{
              boxShadow: `0 0 0 4px ${member.color}20`,
            }}
            onError={(e) => {
              e.target.style.display = "none";
              const wrap = e.target.parentElement;
              wrap.style.background = member.color;
              const initials = document.createElement("span");
              initials.textContent = member.initials;
              Object.assign(initials.style, {
                color: "white",
                fontFamily: "serif",
                fontSize: "1.5rem",
                fontWeight: "700",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "100%",
              });
              wrap.replaceChildren(initials);
            }}
          />
        </div>
        <span
          className="absolute bottom-1 right-1/4 h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white shadow-sm"
          style={{ background: member.color }}
          title={member.department}
        />
      </div>

      <p className="font-serif text-base sm:text-lg font-semibold text-[#0A1F1C] leading-snug">{member.name}</p>
      <p className="mt-1 text-xs text-[#0A1F1C]/60 min-h-[32px] flex items-center">{member.role}</p>

      <div className="mt-2 flex items-center gap-1 text-[11px] text-[#0A1F1C]/40">
        <MapPin size={11} />{member.location}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-[#0A1F1C]/60 line-clamp-2">{member.shortBio}</p>

      <span
        className="mt-4 flex items-center gap-1 text-xs font-semibold transition-all group-hover:gap-2"
        style={{ color: member.color }}
      >
        Read full bio <ChevronRight size={13} />
      </span>
    </button>
  );
}

/* ══════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════ */
export default function MeetTheTeamPage() {
  const { sections } = usePage().props as any;

  const DEFAULT_HERO = {
    eyebrow: 'Meet the team',
    title: 'The people behind',
    title_emphasis: "Nigeria's leading formation platform.",
    intro: "DAS Formation's team of 30+ lawyers, corporate secretaries, technologists, designers, and operations specialists are the reason your business documents arrive on time, every time.",
  };
  const HERO = sections?.hero?.title ? { ...DEFAULT_HERO, ...sections.hero } : DEFAULT_HERO;
  const LABELS = withDefaults(
    { biographyLabel: "Biography", emptyMessage: "No team members found in this department." },
    sections?.labels,
  );

  const DEPARTMENTS = sections?.departments?.length ? sections.departments : DEFAULT_DEPARTMENTS;
  const TEAM = sections?.team_members?.length ? sections.team_members : DEFAULT_TEAM;

  const [activeDept, setActiveDept] = useState("All");
  const [selectedMember, setSelectedMember] = useState(null);
  const scrollRef = useScrollReveal();

  const filtered = activeDept === "All"
    ? TEAM
    : TEAM.filter((m) => m.department === activeDept);

  const deptCounts = DEPARTMENTS.reduce((acc, dept) => {
    acc[dept] = dept === "All" ? TEAM.length : TEAM.filter((m) => m.department === dept).length;
    return acc;
  }, {});

  return (
    <>
      <Head title="Meet the team at DAS Formation">
        <link rel="preconnect" href="https://fonts.bunny.net" />
        <link
          href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
          rel="stylesheet"
        />
      </Head>
      
      {/* Scroll Reveal & Custom Styles */}
      <div ref={scrollRef} className="font-sans antialiased bg-white min-h-screen overflow-x-hidden">
        <ScrollMeter containerRef={null} />
        <Header3 />

        {/* ════════════════════════════
            HERO
        ════════════════════════════ */}
        <section className="relative overflow-hidden bg-gradient-to-r from-[#262444] to-[#201e3d] py-16 sm:py-24">        
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="reveal-on-scroll flex items-center gap-2 mb-4 sm:mb-6">
              <span className="h-px w-8 bg-white/60" />
              <span className="text-xs font-semibold uppercase tracking-widest text-white/70">{HERO.eyebrow}</span>
            </div>
            
            <h1 className="reveal-on-scroll font-serif text-[1.75rem] sm:text-5xl lg:text-6xl leading-tight tracking-tight text-white max-w-4xl font-bold sm:font-normal">
              {HERO.title}{" "}
              <span className="italic font-normal">{HERO.title_emphasis}</span>
            </h1>
            
            <p className="reveal-on-scroll mt-4 sm:mt-6 max-w-3xl text-sm sm:text-base lg:text-lg leading-relaxed text-white/70">
              {HERO.intro}
            </p>
          </div>
        </section>

        {/* ════════════════════════════
            DEPARTMENT FILTER + GRID
        ════════════════════════════ */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-20">
          {/* Department filter pills */}
          <div className="reveal-on-scroll mb-8 sm:mb-12 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
            <div className="flex flex-nowrap sm:flex-wrap gap-2 min-w-max sm:min-w-0">
              {DEPARTMENTS.map((dept) => {
                const count = deptCounts[dept];
                const isActive = activeDept === dept;
                return (
                  <button
                    key={dept}
                    onClick={() => setActiveDept(dept)}
                    className="flex items-center gap-2 rounded-full border px-4 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer"
                    style={{
                      background: isActive ? "#0A1F1C" : "#FFFFFF",
                      borderColor: isActive ? "#0A1F1C" : "rgba(10,31,28,0.12)",
                      color: isActive ? "#ffffff" : "rgba(10,31,28,0.7)",
                      boxShadow: isActive ? "0 4px 12px rgba(10,31,28,0.15)" : "none",
                    }}
                  >
                    {dept}
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        background: isActive ? "rgba(255,255,255,0.2)" : "rgba(10,31,28,0.08)",
                        color: isActive ? "#ffffff" : "rgba(10,31,28,0.6)",
                      }}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filtered.map((member, index) => (
              <TeamCard
                key={member.id}
                index={index}
                member={member}
                onClick={() => setSelectedMember(member)}
              />
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="py-20 text-center">
              <p className="text-sm text-[#0A1F1C]/50">{LABELS.emptyMessage}</p>
            </div>
          )}
        </section>
      </div>

      <CTAFooter />

      {/* ── Bio Modal ── */}
      {selectedMember && (
        <BioModal member={selectedMember} onClose={() => setSelectedMember(null)} />
      )}
    </>
  );
}