import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { Search, ChevronDown, Menu, X, ShieldCheck, BadgeCheck, Star } from "lucide-react";
import ImgSided from "../../../assets/img/right-img.webp";
// NOTE: adjust this path to wherever business-registration.tsx actually lives
// in your Pages directory relative to this file.

// The register modal lives in pages/business-registration.tsx (a 1,700-line
// page with the order modal, paywall, etc.). It is only needed once a visitor
// presses "Check name", so it is loaded on demand with import() instead of a
// static import — which put the whole page into the landing bundle. It is
// prefetched when the browser is idle so the click is still instant.
let registrationModule = null;
function loadRegistration() {
  registrationModule ??= import("@/pages/business-registration");
  return registrationModule;
}
const DEFAULT_ENTITY_ID = "business-name";

/**
 * Formation — Hero Section
 * Nigerian business-name registration / CAC formation landing hero.
 * Layout reference: mintformations.co.uk (nav + search-led hero, photo right)
 */

const NAV_LINKS = [
  { label: "Formation packages", hasMenu: true },
  { label: "Services", hasMenu: true },
  { label: "Resources", hasMenu: true },
  { label: "About us", hasMenu: false },
];

// Fallback trust points, used only if this page hasn't been
// seeded/edited in the pages module yet (see PageContentSeeder /
// Admin > Website Pages > Home).
const DEFAULT_TRUST_POINTS = [
  "Instant CAC name availability check",
  "We handle all CAC paperwork for you",
  "Lifetime free business support, not just on day one",
];

export default function FormationHero({ content = {} }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [registerOpen, setRegisterOpen] = useState(false);
  const [modalStep, setModalStep] = useState("search");
  const [registration, setRegistration] = useState(null); // the lazily loaded module

  // If a mid-registration login/signup redirected back here (see
  // RegisterModal's redirect_to), reopen the modal at the payment step
  // instead of losing progress.
  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const resuming = params.get("continue") === "1" && params.get("entity") === DEFAULT_ENTITY_ID;

    function load() {
      loadRegistration().then((mod) => {
        if (cancelled) return;
        setRegistration(mod);
        if (resuming) {
          const entity = mod.ENTITY_TYPES.find((e) => e.id === DEFAULT_ENTITY_ID) || mod.ENTITY_TYPES[0];
          const resume = mod.consumeResumeParams(entity.id);
          if (resume) {
            setBusinessName(resume.name);
            setModalStep("payment");
            setRegisterOpen(true);
          }
        }
      });
    }

    if (resuming) {
      load();
      return () => { cancelled = true; };
    }
    // Otherwise prefetch once the page has settled.
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(load, { timeout: 4000 })
      : window.setTimeout(load, 2500);
    return () => {
      cancelled = true;
      if (window.requestIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, []);

  // Typing never calls the CAC API — every lookup costs a Prembly call and
  // the endpoint is throttled. The one lookup happens when the guest presses
  // "Check name" (or Enter): that opens the register modal, which checks the
  // name once on open.
  function handleCheckName() {
    if (!businessName.trim()) {
      document.getElementById("business-name")?.focus();
      return;
    }
    setModalStep("search");
    setRegisterOpen(true);
    if (!registration) loadRegistration().then(setRegistration); // click before the prefetch finished
  }

  function handleNameKeyDown(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      handleCheckName();
    }
  }

  const title = content.title ?? "Register your business name in Nigeria, the easy way";
  const subtitle = content.subtitle ?? "Search CAC records instantly, lock in your name, and let our team handle the registration, from start to certificate.";
  const searchLabel = content.searchLabel ?? "Check if your business name is available";
  const trustPoints = content.trustPoints?.length ? content.trustPoints : DEFAULT_TRUST_POINTS;
  const rating = content.rating ?? "4.9/5";
  const reviewText = content.reviewText ?? "2,300+ businesses registered across Nigeria";
  const verifiedBadge = content.verifiedBadge ?? { title: "CAC Verified", subtitle: "Accredited agent" };
  const activityBadge = content.activityBadge ?? { title: "Registered this week", subtitle: "147 new businesses" };
  const heroImage = content.heroImage || ImgSided;
  const searchPlaceholder = content.searchPlaceholder ?? "e.g. Adaeze Foods Limited";
  const searchButtonLabel = content.searchButtonLabel ?? "Check name";

  return (
    <>
    <div className="bg-[#ececfc] font-sans antialiased">
      
      

      {/* ---------- HERO ---------- */}
      <section className="relative z-30 overflow-hidden">
        {/* Subtle background texture: faint guilloché-style rings, nod to certificate watermarks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full opacity-[0.06]"
          style={{
            background:
              "radial-gradient(circle, transparent 0%, transparent 55%, #373461 56%, #373461 58%, transparent 59%)",
          }}
        />

        <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-8 px-4 pb-12 pt-5 sm:gap-12 sm:px-6 sm:py-14 lg:grid-cols-2 lg:gap-10 lg:px-10 lg:py-20">
          {/* ----- LEFT: copy + search ----- */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 max-w-xl"
          >

            <h1 className="font-serif text-[1.75rem] font-bold leading-[1.15] tracking-tight text-[#0A1F1C] sm:mt-5 sm:text-5xl sm:leading-[1.08] lg:text-[3.25rem]">
              {title}
            </h1>

            <p className="mt-2.5 text-[14.5px] leading-snug text-[#0A1F1C]/70 sm:mt-5 sm:text-lg sm:leading-relaxed">
              {subtitle}
            </p>

            {/* Business name search — signature element */}
            <div className="mt-4 sm:mt-8">
              <label
                htmlFor="business-name"
                className="mb-1.5 block text-[13px] font-semibold text-[#0A1F1C] sm:mb-2 sm:text-sm"
              >
                {searchLabel}
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:gap-3">
                <div className="relative flex-1">
                  <Search
                    size={18}
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#0A1F1C]/40"
                  />
                  <input
                    id="business-name"
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    onKeyDown={handleNameKeyDown}
                    placeholder={searchPlaceholder}
                    className="w-full rounded-xl border border-[#0A1F1C]/15 bg-white py-3 pl-10 pr-3 text-base text-[#0A1F1C] sm:py-3.5 sm:pl-11 sm:pr-4 sm:text-[15px] placeholder:text-[#0A1F1C]/35 shadow-sm outline-none transition-shadow focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
                  />
                </div>
                <button
                  onClick={handleCheckName}
                  className="w-full shrink-0 whitespace-nowrap rounded-xl bg-blue-500 px-4 py-3 text-sm font-semibold sm:w-auto sm:px-6 sm:py-3.5 sm:text-[15px] text-white shadow-sm transition-colors hover:bg-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/15"
                >
                  {searchButtonLabel}
                </button>
              </div>
            </div>

            {/* Trust points */}
            <ul className="mt-4 space-y-2 sm:mt-8 sm:space-y-3">
              {trustPoints.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-sm text-[#0A1F1C]/75 sm:text-[15px]">
                  <BadgeCheck size={18} className="mt-0.5 shrink-0 text-blue-500" />
                  {point}
                </li>
              ))}
            </ul>

            {/* Reviews strip */}
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#0A1F1C]/10 pt-4 sm:mt-8 sm:gap-y-3 sm:pt-6">
              <div className="flex items-center gap-1.5">
                <div className="flex">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={15} className="fill-[#D4A954] text-[#D4A954]" />
                  ))}
                </div>
                <span className="text-sm font-semibold text-[#0A1F1C]">{rating}</span>
              </div>
              <span className="text-sm text-[#0A1F1C]/55">
                {reviewText}
              </span>
            </div>
          </motion.div>

          {/* ----- RIGHT: corporate photo with overlapping cards ----- */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 lg:pl-4"
          >
            <div className="relative mx-auto max-w-md lg:max-w-none">
              <div className="overflow-hidden flex  ">
                <img
                  src={heroImage}
                  alt="Nigerian entrepreneur working at his business"
                  width={900}
                  height={600}
                  fetchPriority="high"
                  decoding="async"
                  className="w-full object-cover "
                />
              </div>

              {/* Floating badge — top right */}
              <div className="absolute -top-3 right-2 flex items-center gap-1.5 rounded-xl bg-white px-2.5 py-2 shadow-lg shadow-[#0A1F1C]/10 sm:-top-5 sm:right-8 sm:gap-2 sm:rounded-2xl sm:px-4 sm:py-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-500/10 sm:h-9 sm:w-9">
                  <ShieldCheck size={13} className="text-blue-500 sm:hidden" />
                  <ShieldCheck size={18} className="hidden text-blue-500 sm:block" />
                </span>
                <div className="leading-tight">
                  <p className="text-[11px] font-semibold text-[#0A1F1C] sm:text-sm">{verifiedBadge.title}</p>
                  <p className="text-[10px] text-[#0A1F1C]/55 sm:text-xs">{verifiedBadge.subtitle}</p>
                </div>
              </div>

              {/* Floating card — bottom left, overlapping */}
              <div className="absolute -bottom-4 left-2 w-[80%] max-w-xs rounded-xl bg-white p-2.5 shadow-lg shadow-[#0A1F1C]/10 sm:-bottom-7 sm:left-[-1.5rem] sm:w-auto sm:rounded-2xl sm:p-4">
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="flex -space-x-2">
                    {["#373461", "#D4A954", "#0A1F1C"].map((c, i) => (
                      <span
                        key={i}
                        className="h-5 w-5 rounded-full border-2 border-white sm:h-8 sm:w-8"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <div className="leading-tight">
                    <p className="text-[11px] font-semibold text-[#0A1F1C] sm:text-sm">
                      {activityBadge.title}
                    </p>
                    <p className="text-[10px] text-[#0A1F1C]/55 sm:text-xs">{activityBadge.subtitle}</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>
    </div>

    {registerOpen && registration && (
      <registration.RegisterModal
        entity={registration.ENTITY_TYPES.find((e) => e.id === DEFAULT_ENTITY_ID) || registration.ENTITY_TYPES[0]}
        initialQuery={businessName}
        initialStep={modalStep}
        onClose={() => setRegisterOpen(false)}
      />
    )}
    </>
  );
}