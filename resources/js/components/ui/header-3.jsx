import { Head, usePage } from '@inertiajs/react';
import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Search, ChevronDown, Menu, X, ShieldCheck, BadgeCheck, Star,
  FileText, Building2, Users, Globe2, Palette, Monitor, BookOpen,
  ArrowRight, Phone, MapPin, LayoutGrid, BookMarked, HelpCircle,
} from "lucide-react";
import Logo from '../../../assets/img/logo.jpg';
import LoanImg from '../../../assets/img/loan-bg.jpg';
import SavingsImg from '../../../assets/img/savings-bg.jpg';
import ServicesDropdownPanel from '@/components/ui/service-drop-down';
import OrderModal, { consumeOrderModalResume } from '@/components/ui/order-modal';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { UserMenuContent } from '@/components/user-menu-content';
import { useInitials } from '@/hooks/use-initials';


/**
 * Formation — Hero Section
 * Nav upgraded with rich dropdown mega-menus per main nav item.
 */

/* ─── Nav mega-menu data ─────────────────────────────────────────────── */
const NAV_ITEMS = [
  {
    label: "About us",
    imgSrc: LoanImg,
    groups: [
      {
        heading: "Company",
        items: [
          { icon: Users, label: "About Formation", sub: "Our story since 2015", href: "/about" },
          { icon: Users, label: "Meet the Team", sub: "30+ professionals nationwide", href: "/team" },
          { icon: BookOpen, label: "Careers", sub: "Open roles at Formation", href: "/careers" },
          { icon: Globe2, label: "Press & Media", sub: "News, logos & brand assets", href: "/press" },
        ],
      },
    ],
    cta: { label: "Learn about us", href: "/about" },
  },
  {
    label: "Formation packages",
    imgSrc: '',
    groups: [
      {
        heading: "Register a business",
        items: [
          { icon: FileText, label: "Business Name Registration", sub: "CAC cert in 24–48 hrs", href: "/business-registration#business-name" },
          { icon: Building2, label: "Private Limited Company (Ltd)", sub: "Full RC incorporation", href: "/business-registration#private-ltd", badge: "Popular" },
          { icon: Users, label: "Public Limited Company (Plc)", sub: "For publicly traded entities", href: "/business-registration#plc" },
          { icon: Globe2, label: "Business Name Reservation", sub: "Check CAC availability instantly", href: "/business-registration#reservation" },
        ],
      },
      {
        heading: "Register a business",
        items: [          
          { icon: Globe2, label: "Limited Liability Partnership (LLP)", sub: "Full incorporation", href: "/business-registration#llp" },
          { icon: BookMarked, label: "Incorporated Trustee (NGO)", sub: "Non-profit & faith organisations", href: "/business-registration#ngo" },
          { icon: Star, label: "Trademark Registration", sub: "Protect your brand", href: "/business-registration#trademark" },
          { icon: FileText, label: "TIN & VAT Registration", sub: "Compliance for businesses", href: "/business-registration#tin-vat" },
        ],
      },
      {
        heading: "Compare plans",
        items: [
          { icon: LayoutGrid, label: "Package 01", sub: "Starter · ₦45,000/mo", href: "/packages" },
          { icon: LayoutGrid, label: "Package 02", sub: "Growth · ₦120,000/mo", href: "/packages", badge: "Best value" },
          { icon: LayoutGrid, label: "Package 03", sub: "Launch · ₦280,000/mo", href: "/packages" },
        ],
      },
    ],
    cta: { label: "See all packages", href: "/packages" },
  },
  {
    label: "Services",
    imgSrc: '',
    groups: [
      {
        heading: "Address & presence",
        items: [
          { icon: MapPin, label: "Virtual Address – Lagos", sub: "Ikoyi, Victoria Island", href: "/services" },
          { icon: MapPin, label: "Virtual Address – Abuja", sub: "Maitama, Wuse II", href: "/services" },
          { icon: MapPin, label: "Virtual Address – Port Harcourt", sub: "GRA Phase 2", href: "/services" },
          { icon: Phone, label: "Meeting Room Hire", sub: "By the hour, pan-Nigeria", href: "/services" },
        ],
      },
      {
        heading: "Brand & digital",
        items: [
          { icon: Palette, label: "Logo & Brand Identity", sub: "From ₦85,000 · 3 concepts", href: "#" },
          { icon: Monitor, label: "Business Website Design", sub: "From ₦180,000 · 8 pages", href: "#" },
          { icon: BookOpen, label: "Business Brochure Design", sub: "From ₦55,000 · print-ready", href: "#" },
        ],
      },
      {
        heading: "Compliance",
        items: [
          { icon: ShieldCheck, label: "Annual Returns Filing", sub: "CAMA 2020 compliant", href: "#" },
          { icon: FileText, label: "Change of Directors / Address", sub: "CAC filings handled", href: "#" },
          { icon: BookMarked, label: "CAMA 2020 Compliance Audit", sub: "Annual review & report", href: "#" },
        ],
      },
    ],
    cta: { label: "View all services", href: "#" },
  },
  {
    label: "Resources",
    imgSrc: SavingsImg,
    groups: [
      {
        heading: "Learn",
        items: [
          { icon: BookOpen, label: "Blog & Business Guides", sub: "CAC tips, CAMA updates & more", href: "/blog" },
          { icon: HelpCircle, label: "FAQs", sub: "Common questions answered", href: "/faqs" },
          { icon: FileText, label: "Document Templates", sub: "Resolutions, letters & forms", href: "/document-templates" },
        ],
      },
      {
        heading: "Get help",
        items: [
          { icon: Phone, label: "Talk to an Advisor", sub: "Free 15-min consultation", href: "/contacts" },
          { icon: Monitor, label: "Live Chat Support", sub: "Mon–Fri, 8am–6pm WAT", href: "/contacts" },
          { icon: MapPin, label: "Visit an Office", sub: "Lagos · Abuja · Port Harcourt", href: "/contacts" },
        ],
      },
    ],
    cta: { label: "Browse resources", href: "#" },
  },

];

const TRUST_POINTS = [
  "Instant CAC name availability check",
  "We handle all CAC paperwork for you",
  "Lifetime free business support, not just on day one",
];

/* ─── Dropdown panel ─────────────────────────────────────────────────── */
function DropdownPanel({ item, onClose }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="absolute left-1/2 top-full z-50 mt-2 w-max min-w-[min(560px,calc(100vw-2rem))] max-w-[min(860px,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-2xl bg-white shadow-xl shadow-[#0A1F1C]/10"
      onMouseLeave={onClose}
    >
      <div className="flex flex-wrap gap-6">
        {item.imgSrc && (<img src={item.imgSrc} className="max-w-52 h-fit rounded-lg" />)}
        <div className={`grid gap-0 divide-x divide-[#0A1F1C]/6 ${item.groups.length === 1 ? "grid-cols-1" : item.groups.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
          {item.groups.map((group) => (
            <div key={group.heading} className="p-5">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">
                {group.heading}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((subItem) => {
                  const Icon = subItem.icon;
                  return (
                    <li key={subItem.label}>
                      <a
                        href={subItem.href}
                        className="group/item flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-[#373461]/5"
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#373461]/8 transition-colors group-hover/item:bg-[#373461]/15">
                          <Icon size={15} className="text-[#373461]" />
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-2">
                            <span className="block text-[13px] font-semibold text-[#0A1F1C] group-hover/item:text-[#373461]">
                              {subItem.label}
                            </span>
                            {subItem.badge && (
                              <span className="rounded-full bg-[#D4A954]/15 px-2 py-0.5 text-[10px] font-bold text-[#D4A954]">
                                {subItem.badge}
                              </span>
                            )}
                          </span>
                          <span className="block text-[12px] text-[#0A1F1C]/45 mt-0.5">{subItem.sub}</span>
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Footer CTA strip */}
      <div className="flex items-center justify-between border-t border-[#0A1F1C]/6 bg-gray-100 px-6 py-3">
        <span className="text-[12px] text-[#0A1F1C]/40">
          Need help choosing? Call{" "}
          <span className="font-semibold text-[#0A1F1C]/60">0800 123 4567</span>
        </span>
        <a
          href={item.cta.href}
          className="flex items-center gap-1 text-[13px] font-semibold text-[#373461] transition-colors hover:text-[#19182e]"
        >
          {item.cta.label}
          <ArrowRight size={13} />
        </a>
      </div>
    </motion.div>
  );
}

/* ─── Mobile accordion item ──────────────────────────────────────────── */
function MobileNavItem({ item }) {
  const [open, setOpen] = useState(false);

  if (!item.groups) {
    return (
      <a href="#" className="block py-3 text-[15px] font-medium text-[#0A1F1C]/80">
        {item.label}
      </a>
    );
  }

  return (
    <div className="border-b border-[#0A1F1C]/6 last:border-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between py-3.5 text-left text-[15px] font-medium text-[#0A1F1C]/80"
      >
        {item.label}
        <ChevronDown
          size={16}
          className="text-[#0A1F1C]/40 transition-transform duration-200"
          style={{ transform: open ? "rotate(180deg)" : "rotate(0)" }}
        />
      </button>

      <div
        style={{
          display: "grid",
          gridTemplateRows: open ? "1fr" : "0fr",
          transition: "grid-template-rows 0.3s ease",
        }}
      >
        <div style={{ overflow: "hidden" }}>
          <div className="pb-3 pl-1">
            {item.groups.map((group) => (
              <div key={group.heading} className="mb-4">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">
                  {group.heading}
                </p>
                <ul className="space-y-1">
                  {group.items.map((sub) => {
                    const Icon = sub.icon;
                    return (
                      <li key={sub.label}>
                        <a
                          href={sub.href}
                          className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-[14px] text-[#0A1F1C]/70 hover:bg-[#373461]/5 hover:text-[#373461]"
                        >
                          <Icon size={14} className="shrink-0 text-[#373461]/70" />
                          {sub.label}
                          {sub.badge && (
                            <span className="rounded-full bg-[#D4A954]/15 px-2 py-0.5 text-[10px] font-bold text-[#D4A954]">
                              {sub.badge}
                            </span>
                          )}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Main component ─────────────────────────────────────────────────── */
export default function FormationHeader() {
  const { auth } = usePage().props;

  const [menuOpen, setMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState(null);
  const [businessName, setBusinessName] = useState("");
  const [checkState, setCheckState] = useState("idle");
  const navRef = useRef(null);
  const [scrolled, setScrolled] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  // True only when the modal is being reopened right after an inline
  // sign-in/sign-up triggered by this same button — see
  // consumeOrderModalResume()'s doc comment in order-modal.tsx for why
  // this round-trip is necessary (Header isn't a persistent Inertia
  // layout, so it fully remounts on that redirect and loses the "modal
  // was open" state otherwise).
  const [orderModalResumed, setOrderModalResumed] = useState(false);

  const getInitials = useInitials();

  function openOrderModal() {
    setMenuOpen(false);
    setOrderModalOpen(true);
  }

  // Runs once on mount — if we're back here because
  // order-modal.tsx just sent the user off to sign in/up inline, reopen
  // the modal straight past the auth gate.
  useEffect(() => {
    if (consumeOrderModalResume()) {
      setOrderModalResumed(true);
      setOrderModalOpen(true);
    }
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handler(e) {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setActiveNav(null);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 40) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);


  const statusCopy = useMemo(() => {
    switch (checkState) {
      case "checking": return { text: "Checking with CAC…", tone: "checking" };
      case "available": return { text: `"${businessName}" looks available`, tone: "available" };
      case "taken": return { text: `"${businessName}" is already registered`, tone: "taken" };
      default: return null;
    }
  }, [checkState, businessName]);

  function handleNameChange(e) {
    const value = e.target.value;
    setBusinessName(value);
    if (!value.trim()) { setCheckState("idle"); return; }
    setCheckState("checking");
    window.clearTimeout(handleNameChange._t);
    handleNameChange._t = window.setTimeout(() => {
      setCheckState(value.trim().length % 4 === 0 ? "taken" : "available");
    }, 700);
  }

  return (

    <motion.header
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="w-full font-sans bg-white border-b border-[#0A1F1C]/10 text-slate-800"
      ref={navRef}
    >
      {/* 1. TOP UTILITY BAR */}
      {/* Note: this previously had a bare `sticky` class with no top/bottom
          offset — per the CSS spec, sticky positioning needs a threshold to
          know when to stick, so without one it behaves as static and never
          actually sticks. Removed as dead code; the bar underneath handles
          the "fixed on scroll" behavior via the `scrolled` state instead. */}
      <div className="bg-slate-900 text-slate-300 text-xs py-2 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-y-1.5 gap-x-4">
          <div className="flex items-center space-x-4">
            <a href="tel:02071128684" className="flex items-center space-x-1.5 hover:text-blue-400 transition-colors">
              <Phone size={13} className="text-blue-400 shrink-0" />
              <span className="font-semibold tracking-wide whitespace-nowrap">0207 112 8684</span>
            </a>
            <span className="hidden md:inline text-slate-500">|</span>
            <span className="hidden md:inline text-slate-400">Mon - Fri: 9:00 AM - 6:00 PM GMT</span>
          </div>

          <div className="flex items-center space-x-5">
            { auth.user ? (
              <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                      <Button
                          variant="ghost"
                          className="size-10 rounded-full p-1"
                      >
                          <Avatar className="size-8 overflow-hidden rounded-full">
                              <AvatarImage
                                  src={auth.user?.avatar}
                                  alt={auth.user?.name}
                              />
                              <AvatarFallback className="rounded-lg bg-neutral-200 text-black dark:bg-neutral-700 dark:text-white">
                                  {getInitials(auth.user?.name ?? '')}
                              </AvatarFallback>
                          </Avatar>
                      </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56" align="end">
                      {auth.user && (
                          <UserMenuContent user={auth.user} />
                      )}
                  </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <a href="/login" className="text-slate-200 hover:text-blue-400 font-medium transition-colors">
                  Login
                </a>
                <a href="/register" className="bg-blue-500 hover:bg-blue-600 text-slate-950 font-bold px-3 py-1 rounded transition-all shadow-sm">
                  Register
                </a>
              </>
            )}
          </div>
        </div>
      </div>
      <div className={`w-full bg-white/96 backdrop-blur-sm z-40 transition-all duration-200 ${scrolled ? 'fixed top-0 shadow-md border-b-0' : 'relative border-b border-slate-100'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex justify-between items-center">
          {/* Logo */}
          <a href="/" className="flex items-center space-x-2">
            <img src={Logo} className="w-24 " />
          </a>

          {/* Desktop nav items */}
          <div className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map((item) => {
              const isActive = activeNav === item.label;
              return (
                <div key={item.label} className="relative">
                  <button
                    onMouseEnter={() => setActiveNav(item.label)}
                    onClick={() => setActiveNav(isActive ? null : item.label)}
                    className={`flex items-center gap-1 rounded-lg px-3.5 py-2 text-[15px] font-medium transition-colors ${isActive
                        ? "bg-[#373461]/8 text-[#373461]"
                        : "text-[#0A1F1C]/75 hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C]"
                      }`}
                  >
                    {item.label}
                    {item.groups && (
                      <ChevronDown
                        size={14}
                        className="transition-transform duration-200"
                        style={{ transform: isActive ? "rotate(180deg)" : "rotate(0)" }}
                      />
                    )}
                  </button>

                  {/* Dropdown */}
                  <AnimatePresence>
                    {isActive && item.label !== "Services" && item.groups && (
                      <DropdownPanel item={item} onClose={() => setActiveNav(null)} />
                    )}
                  </AnimatePresence>
                  {isActive && item.label === "Services" && (
                    <ServicesDropdownPanel />
                  )}
                </div>
              );
            })}
          </div>

          {/* Right actions */}
          <div className="hidden items-center gap-5 lg:flex">
            <button
              type="button"
              onClick={openOrderModal}
              className="rounded-full bg-[#373461] px-5 py-2.5 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#423d9c] active:scale-95"
            >
              Order a service
            </button>
          </div>

          {/* Mobile hamburger */}
          <button
            className="lg:hidden text-[#0A1F1C]"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X size={26} /> : <Menu size={26} />}
          </button>
        </div>
      </div>
      {/* Spacer: the nav row above switches to `fixed` once `scrolled` is
          true, taking it out of document flow. Without this, the page
          content below would jump up by the header's height (h-20) every
          time that happens. */}
      {scrolled && <div className="h-20" aria-hidden="true" />}

      {/* ── Mobile menu ── */}
      <div
        style={{
          display: "grid",
          gridTemplateRows: menuOpen ? "1fr" : "0fr",
          transition: "grid-template-rows 0.35s ease",
        }}
        className="border-t border-[#0A1F1C]/8 bg-[#F7F5F0] lg:hidden"
      >
        <div style={{ overflow: "hidden" }}>
          <div className="px-6 py-4 space-y-1">
            {NAV_ITEMS.map((item) => (
              <MobileNavItem key={item.label} item={item} />
            ))}
            <div className="pt-4 space-y-3 border-t border-[#0A1F1C]/6 mt-2">
              <a
                href="tel:+2348001234567"
                className="flex items-center gap-2 text-[15px] font-medium text-[#0A1F1C]/70"
              >
                <Phone size={15} className="text-[#373461]" />
                0800 123 4567
              </a>
              <button
                type="button"
                onClick={openOrderModal}
                className="w-full rounded-full bg-[#373461] px-5 py-3 text-[15px] font-semibold text-white"
              >
                Order a service
              </button>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {orderModalOpen && (
          <OrderModal
            initialAuthed={orderModalResumed}
            onClose={() => {
              setOrderModalOpen(false);
              setOrderModalResumed(false);
            }}
          />
        )}
      </AnimatePresence>
    </motion.header>


  );
}