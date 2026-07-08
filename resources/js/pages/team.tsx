import React, { useState, useEffect, useRef } from "react";
import {
  X, Linkedin, Twitter, Mail, MapPin, Phone,
  ArrowRight, Menu, Users, Award, Globe2, ChevronRight,
} from "lucide-react";
import ScrollMeter from "@/components/ui/scroll-meter";
import { Head } from "@inertiajs/react";
import Header3 from "@/components/ui/header-3";
import CTAFooter from "@/components/ui/cta-footer";

import Oworu from "../../assets/img/sola-oworu.jpeg";
import Adaeze from "../../assets/img/adaeza-onu.jpeg";
import Mene from "../../assets/img/mene-ruth.jpeg";
import Bukky from "../../assets/img/bukola-o.jpeg";
import ImgPlaceholder from "../../assets/img/img-placeholder.jpg"

/**
 * Formation — Meet the Team Page
 * Circular member photos · department filter · bio popup modal
 */

/* ══════════════════════════════════════════════════════════
   TEAM DATA
══════════════════════════════════════════════════════════ */
const DEPARTMENTS = ["All", "Leadership", "Corporate Services", "Technology", "Creative", "Operations", "Advisory"];

const TEAM = [
  /* ── LEADERSHIP ── */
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
    fullBio: `Olubukola Olorunfemi is a proactive and goal-oriented executive with extensive experience in strategic planning, business optimization, and corporate operations management. She holds a Master's degree in Environmental Sustainability Management and is currently pursuing a Ph.D. in Environmental Resource Management. Since joining DAS Group, she has risen from
Administrative Manager and Executive Assistant to General Manager, where she currently oversees daily operations, implements corporate strategic plans, manages multi-million naira budgets, and builds high-leverage institutional partnerships.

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
    shortBio: "Oghenemine Ruth Okotie is a results-driven legal practitioner and corporate administrator specializing in contract management, regulatory asset protection, and corporate procurement strategy. ",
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

He joined Formation in 2023 to build the company's creative studio from the ground up — and within 18 months had assembled a team of six designers, two web developers, and a copywriter, collectively delivering over 200 brand identity projects and 80 business websites for Formation clients.

Emeka's design philosophy is rooted in cultural specificity: he believes that Nigerian businesses deserve brand identities that reflect their context, their audiences, and their ambitions — not generic templates designed for a Western market. Under his direction, Formation's creative output has been recognised by the African Design Awards and featured in Wallpaper* magazine's annual Design Directory.

He holds a BA in Graphic Design from Coventry University and is a member of the Chartered Society of Designers.`,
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
    fullBio: `Ngozi Kalu joined Formation in 2017 as an Operations Coordinator and has grown with the company to become its Head of Operations — a role that encompasses oversight of Formation's registered address network, mail handling centres, coworking facilities, courier partnerships, and the company's five-city office infrastructure.

She manages a team of 14 operations staff across Lagos, Abuja, Port Harcourt, Kano, and Enugu, and is responsible for ensuring that every physical touchpoint of Formation's service — from the moment a client's mail arrives at a registered address to the moment their CAC certificate is couriered — meets the company's documented service level agreements.

Under her management, Formation's mail handling SLA (same-day scanning within 3 hours of receipt) has been met at a 97.8% rate over the past 24 months — a result she attributes to a combination of process rigour and genuine investment in the professional development of her front-line team. She also manages Formation's logistics contracts with three national courier providers and a specialist document security firm.

Ngozi holds a BSc in Business Management from the University of Benin and a PGD in Operations Management from the Lagos Business School. She is a member of the Chartered Institute of Logistics and Transport Nigeria.`,
    credentials: ["BSc Business Management, University of Benin", "PGD Operations Management, Lagos Business School", "CILT Nigeria — Member", "7 years at Formation"],
  },

  /* ── CORPORATE SERVICES ── */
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
    fullBio: `Tochukwu Eze is one of Formation's most experienced corporate secretaries, having joined the company in 2019 after four years at a mid-tier Lagos law firm where he specialised in corporate and commercial transactions. He holds an LLB from the University of Ibadan and is an Associate of the Institute of Chartered Secretaries and Administrators (ACIS).

At Formation, Tochukwu handles the most complex incorporation and restructuring matters — including multi-entity holding company structures, foreign subsidiary incorporations, and CAMA 2020 re-registration projects for legacy companies. He has led over 300 company incorporation projects since joining Formation.

He is also Formation's internal subject matter expert on the treatment of foreign directors and shareholders under CAC's current KYC requirements — a fast-evolving area of practice that affects a growing number of Formation's clients as Nigerian businesses attract international investment`,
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
    fullBio: `Aisha Musa joined Formation's Abuja office in 2021, bringing five years of compliance experience from the regulatory affairs team of a Pan-African commercial bank. She holds a BSc in Accounting from the University of Abuja and is a Certified Compliance and Ethics Professional (CCEP).

Aisha manages Formation's annual returns filing service for the Abuja client portfolio — ensuring that every company under her management meets its CAC statutory deadlines without exception. She also conducts CAMA 2020 compliance audits, producing written audit reports that identify gaps and provide structured 12-month remediation roadmaps.

Her proximity to the Abuja CAC headquarters gives Formation's clients a significant advantage in regulatory matters requiring in-person engagement with CAC officials — a service that Aisha provides on behalf of clients whose principal officers are based in Lagos or overseas.`,
    credentials: ["BSc Accounting, University of Abuja", "CCEP — Certified Compliance & Ethics Professional", "5 years, Pan-African commercial bank"],
  },

  ];

/* ══════════════════════════════════════════════════════════
   BIO MODAL
══════════════════════════════════════════════════════════ */
function BioModal({ member, onClose }) {
  const overlayRef = useRef(null);

  // Close on Escape key
  useEffect(() => {
    function handler(e) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", handler);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  // Close on overlay click
  function handleOverlayClick(e) {
    if (e.target === overlayRef.current) onClose();
  }

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
      style={{ background: "rgba(10,31,28,0.65)", backdropFilter: "blur(4px)" }}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
        style={{ boxShadow: "0 32px 80px rgba(10,31,28,0.25)" }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close bio"
          className="absolute right-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[#0A1F1C]/8 text-[#0A1F1C]/50 transition-all hover:bg-[#0A1F1C]/15 hover:text-[#0A1F1C]"
        >
          <X size={18} />
        </button>

        {/* Header band */}
        <div
          className="relative overflow-hidden rounded-t-3xl px-8 py-8"
          style={{ background: member.color }}
        >
          {/* Decorative ring */}
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-10"
            style={{ background: "radial-gradient(circle, transparent 55%, #fff 56%, #fff 58%, transparent 59%)" }} />

          <div className="flex items-start gap-5">
            {/* Circular photo */}
            <div className="shrink-0">
              <div
                className="h-24 w-24 overflow-hidden rounded-full ring-4 ring-white/30 shadow-xl"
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
            <div className="pt-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-white/55 mb-1">
                {member.department}
              </p>
              <h2 className="font-serif text-2xl font-semibold text-white leading-tight">
                {member.name}
              </h2>
              <p className="mt-0.5 text-[15px] text-white/70">{member.role}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <span className="flex items-center gap-1.5 text-[12px] text-white/55">
                  <MapPin size={12} /> {member.location}
                </span>
                <a href={`mailto:${member.email}`} className="flex items-center gap-1.5 text-[12px] text-white/55 hover:text-white transition-colors">
                  <Mail size={12} /> {member.email}
                </a>
              </div>
              {/* Social */}
              <div className="mt-3 flex gap-2">
                <a href={member.linkedin} aria-label="LinkedIn"
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-white/70 hover:bg-white/25 hover:text-white transition-colors">
                  <Linkedin size={13} />
                </a>
                <a href={member.twitter} aria-label="X / Twitter"
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-white/70 hover:bg-white/25 hover:text-white transition-colors">
                  <Twitter size={13} />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="px-8 py-7">
          {/* Full bio */}
          <div className="mb-6">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">Biography</p>
            <div className="space-y-3">
              {member.fullBio.split("\n\n").map((para, i) => (
                <p key={i} className="text-[14px] leading-relaxed text-[#0A1F1C]/70">{para}</p>
              ))}
            </div>
          </div>

          {/* Credentials */}
          {member.credentials && (
            <div className="rounded-2xl border border-[#0A1F1C]/8 bg-[#F7F5F0] p-5">
              <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">Credentials</p>
              <ul className="space-y-2">
                {member.credentials.map((c) => (
                  <li key={c} className="flex items-start gap-2.5 text-[13px] text-[#0A1F1C]/70">
                    <Award size={13} className="mt-0.5 shrink-0" style={{ color: member.color }} />
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Contact CTA */}
          <a
            href={`mailto:${member.email}`}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[14px] font-semibold text-white transition-all hover:opacity-90 active:scale-[0.98]"
            style={{ background: member.color }}
          >
            <Mail size={15} /> Email {member.name.split(" ")[0]}
          </a>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   TEAM MEMBER CARD
══════════════════════════════════════════════════════════ */
function TeamCard({ member, onClick }) {
  return (
    <button
      onClick={onClick}
      className="group flex flex-col items-center rounded-3xl border border-[#0A1F1C]/8 bg-white p-6 text-center shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-[#0A1F1C]/10 hover:border-[#0A1F1C]/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E4F]"
    >
      {/* Circular photo */}
      <div className="relative mb-4">
        <div
          className="h-48 w-48 overflow-hidden group-hover:ring-8"          
        >
          <img
            src={member.photo}
            alt={member.name}
            className="h-full w-full rounded-full ring-4 absolute top-0 object-cover transition-transform duration-500 group-hover:scale-110"
            style={{ ringColor: member.color + "30" ,
              boxShadow: `0 0 0 4px ${member.color}20`,
            }}
            onError={(e) => {
              e.target.style.display = "none";
              e.target.parentElement.style.background = member.color;
              e.target.parentElement.innerHTML = `<span style="color:white;font-family:serif;font-size:1.25rem;font-weight:700;display:flex;align-items:center;justify-content:center;height:100%">${member.initials}</span>`;
            }}
          />
          <span
            className="absolute bottom-1.5 right-6 h-5 w-5 rounded-full border-2 border-white shadow-sm"
            style={{ background: member.color }}
            title={member.department}
          />
        </div>
        {/* Department dot */}
        
      </div>

      <p className="font-serif text-base font-semibold text-[#0A1F1C] leading-snug">{member.name}</p>
      <p className="mt-0.5 text-[12px] text-[#0A1F1C]/50">{member.role}</p>

      <div className="mt-2 flex items-center gap-1 text-[11px] text-[#0A1F1C]/35">
        <MapPin size={10} />{member.location}
      </div>

      <p className="mt-3 text-[12px] leading-relaxed text-[#0A1F1C]/55 line-clamp-2">{member.shortBio}</p>

      <span
        className="mt-4 flex items-center gap-1 text-[12px] font-semibold transition-all group-hover:gap-2"
        style={{ color: member.color }}
      >
        Read full bio <ChevronRight size={12} />
      </span>
    </button>
  );
}

/* ══════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════ */
export default function MeetTheTeamPage() {
  const [mobileMenu, setMobileMenu] = useState(false);
  const [activeDept, setActiveDept] = useState("All");
  const [selectedMember, setSelectedMember] = useState(null);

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
        <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&display=swap');
    
        * {
            font-family: 'Poppins', sans-serif;
        }
    `}</style>

        <div className="font-sans antialiased pb-10 bg-white">

            <ScrollMeter containerRef={null} />
            <Header3 />
    
    

      {/* ════════════════════════════
          HERO
      ════════════════════════════ */}
      <section className="relative overflow-hidden bg-linear-to-r from-[#262444] to-[#201e3d]">        

        <div className="relative z-10 mx-auto max-w-7xl px-6 py-20 lg:px-10 lg:py-18">
          <div className="flex items-center gap-2 mb-5">
            <span className="h-px w-8 bg-white/60" />
            <span className="text-xs font-semibold uppercase tracking-widest text-white/60">Meet the team</span>
          </div>
          <h1 className="font-serif text-[3rem] leading-[1.08] tracking-tight text-white sm:text-6xl lg:text-[3.75rem] max-w-5xl">
            The people behind{" "}
            <span className="italic text-white">Nigeria's leading formation platform.</span>
          </h1>
          <p className="mt-5 max-w-5xl text-[17px] leading-relaxed text-white/60">
            DAS Formation's team of 30+ lawyers, corporate secretaries, technologists, designers, and operations specialists are the reason your business documents arrive on time, every time.
          </p>
          {/* <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3">
            {[
              { icon: Users, text: "30+ professionals" },
              { icon: Globe2, text: "5 cities across Nigeria" },
              { icon: Award, text: "Combined 200+ years of experience" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2 text-[14px] text-white/50">
                <Icon size={15} className="text-[#D4A954]" /> {text}
              </div>
            ))}
          </div> */}

          {/* Floating circular photo stack preview */}
          {/* <div className="mt-8 flex items-center gap-3">
            <div className="flex -space-x-3">
              {TEAM.slice(0, 6).map((m) => (
                <div
                  key={m.id}
                  className="h-10 w-10 overflow-hidden rounded-full border-2 border-[#0A1F1C] shadow-md"
                  style={{ background: m.color }}
                >
                  <img src={m.photo} alt={m.name} className="h-full w-full object-cover"
                    onError={(e) => { e.target.style.display="none"; }} />
                </div>
              ))}
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#0A1F1C] bg-[#D4A954] text-[11px] font-bold text-[#0A1F1C]">
                +{TEAM.length - 6}
              </div>
            </div>
            <p className="text-[13px] text-white/45">
              {TEAM.length} team members · Click any card to read their full biography
            </p>
          </div> */}
        </div>
      </section>

      {/* ════════════════════════════
          DEPARTMENT FILTER + GRID
      ════════════════════════════ */}
      <section className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        {/* Department filter pills */}
        <div className="mb-10 flex flex-wrap gap-2">
          {DEPARTMENTS.map((dept) => {
            const count = deptCounts[dept];
            const isActive = activeDept === dept;
            return (
              <button
                key={dept}
                onClick={() => setActiveDept(dept)}
                className="flex items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-semibold transition-all"
                style={{
                  background: isActive ? "#0A1F1C" : "#FFFFFF",
                  borderColor: isActive ? "#0A1F1C" : "rgba(10,31,28,0.10)",
                  color: isActive ? "#ffffff" : "rgba(10,31,28,0.65)",
                  boxShadow: isActive ? "none" : "0 1px 4px rgba(10,31,28,0.06)",
                }}
              >
                {dept}
                <span
                  className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                  style={{
                    background: isActive ? "rgba(255,255,255,0.15)" : "rgba(10,31,28,0.07)",
                    color: isActive ? "rgba(255,255,255,0.8)" : "rgba(10,31,28,0.45)",
                  }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Grid */}
        <div className="grid mt-36 grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((member) => (
            <TeamCard
              key={member.id}
              member={member}
              onClick={() => setSelectedMember(member)}
            />
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="py-20 text-center">
            <p className="text-[15px] text-[#0A1F1C]/40">No team members found in this department.</p>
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
