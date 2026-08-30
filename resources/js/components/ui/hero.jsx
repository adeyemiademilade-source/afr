import React, { useState, useMemo, useRef, useEffect } from "react";
import { motion } from "motion/react";
import { Search, ChevronDown, Menu, X, ShieldCheck, BadgeCheck, Star } from "lucide-react";
import ImgSided from "../../../assets/img/right-img.png";
// NOTE: adjust this path to wherever business-registration.tsx actually lives
// in your Pages directory relative to this file.
import { RegisterModal, ENTITY_TYPES, consumeResumeParams } from "@/pages/business-registration";
import { checkBusinessNameAvailability } from "@/lib/checkBusinessName";

const DEFAULT_ENTITY = ENTITY_TYPES.find((e) => e.id === "business-name") || ENTITY_TYPES[0];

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

const TRUST_POINTS = [
  "Instant CAC name availability check",
  "We handle all CAC paperwork for you",
  "Lifetime free business support, not just on day one",
];

export default function FormationHero() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [checkState, setCheckState] = useState("idle"); // idle | checking | available | taken | error
  const [registerOpen, setRegisterOpen] = useState(false);
  const [modalStep, setModalStep] = useState("search");
  const debounceRef = useRef(null);
  const abortRef = useRef(null);

  // If a mid-registration login/signup redirected back here (see
  // RegisterModal's redirect_to), reopen the modal at the payment step
  // instead of losing progress.
  useEffect(() => {
    const resume = consumeResumeParams(DEFAULT_ENTITY.id);
    if (resume) {
      setBusinessName(resume.name);
      setModalStep("payment");
      setRegisterOpen(true);
    }
  }, []);

  const statusCopy = useMemo(() => {
    switch (checkState) {
      case "checking":
        return { text: "Checking with CAC…", tone: "checking" };
      case "available":
        return { text: `"${businessName}" looks available`, tone: "available" };
      case "taken":
        return { text: `"${businessName}" is already registered`, tone: "taken" };
      case "error":
        return { text: "Couldn't reach the CAC register — try again", tone: "taken" };
      default:
        return null;
    }
  }, [checkState, businessName]);

  // Clean up any in-flight request/timer on unmount
  useEffect(() => {
    return () => {
      window.clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, []);

  function handleCheckName() {
    if (!businessName.trim()) {
      document.getElementById("business-name")?.focus();
      return;
    }
    setModalStep("search");
    setRegisterOpen(true);
  }

  function runCheck(value) {
    setCheckState("checking");
    window.clearTimeout(debounceRef.current);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    (async () => {
      try {
        const result = await checkBusinessNameAvailability(value.trim(), {
          signal: controller.signal,
        });
        setCheckState(result.available ? "available" : "taken");
      } catch (err) {
        if (err.name === "AbortError" || err.name === "CanceledError") return;
        setCheckState("error");
      }
    })();
  }

  function handleNameChange(e) {
    const value = e.target.value;
    setBusinessName(value);

    window.clearTimeout(debounceRef.current);
    abortRef.current?.abort();

    if (!value.trim()) {
      setCheckState("idle");
      return;
    }

    setCheckState("checking");
    debounceRef.current = window.setTimeout(() => runCheck(value), 450);
  }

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

        <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-12 px-6 py-14 lg:grid-cols-2 lg:gap-10 lg:px-10 lg:py-20">
          {/* ----- LEFT: copy + search ----- */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 max-w-xl"
          >

            <h1 className="mt-5 font-serif text-[2.5rem] leading-[1.08] tracking-tight text-[#0A1F1C] sm:text-5xl lg:text-[3.25rem]">
              Register your business name in Nigeria, the easy way
            </h1>

            <p className="mt-5 text-lg leading-relaxed text-[#0A1F1C]/70">
              Search CAC records instantly, lock in your name, and let our
              team handle the registration, from start to certificate.
            </p>

            {/* Business name search — signature element */}
            <div className="mt-8">
              <label
                htmlFor="business-name"
                className="mb-2 block text-sm font-semibold text-[#0A1F1C]"
              >
                Check if your business name is available
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search
                    size={18}
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#0A1F1C]/40"
                  />
                  <input
                    id="business-name"
                    type="text"
                    value={businessName}
                    onChange={handleNameChange}
                    placeholder="e.g. Adaeze Foods Limited"
                    className="w-full rounded-xl border border-[#0A1F1C]/15 bg-white py-3.5 pl-11 pr-4 text-[15px] text-[#0A1F1C] placeholder:text-[#0A1F1C]/35 shadow-sm outline-none transition-shadow focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
                  />
                </div>
                <button
                  onClick={handleCheckName}
                  className="shrink-0 rounded-xl bg-blue-500 px-6 py-3.5 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/15"
                >
                  Check name
                </button>
              </div>

              {/* Live status row */}
              <div className="mt-3 min-h-[24px]">
                {statusCopy && (
                  <p
                    className={`flex items-center gap-2 text-sm font-medium ${
                      statusCopy.tone === "available"
                        ? "text-[#373461]"
                        : statusCopy.tone === "taken"
                        ? "text-[#B3401F]"
                        : "text-[#0A1F1C]/50"
                    }`}
                  >
                    {statusCopy.tone === "available" && (
                      <span className="h-2 w-2 rounded-full bg-[#373461]" />
                    )}
                    {statusCopy.tone === "taken" && (
                      <span className="h-2 w-2 rounded-full bg-[#B3401F]" />
                    )}
                    {statusCopy.tone === "checking" && (
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#0A1F1C]/40" />
                    )}
                    {statusCopy.text}
                    {checkState === "error" && (
                      <button
                        onClick={() => runCheck(businessName)}
                        className="font-semibold text-blue-500 hover:text-blue-600"
                      >
                        Try again
                      </button>
                    )}
                  </p>
                )}
              </div>
            </div>

            {/* Trust points */}
            <ul className="mt-8 space-y-3">
              {TRUST_POINTS.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-[15px] text-[#0A1F1C]/75">
                  <BadgeCheck size={18} className="mt-0.5 shrink-0 text-blue-500" />
                  {point}
                </li>
              ))}
            </ul>

            {/* Reviews strip */}
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-[#0A1F1C]/10 pt-6">
              <div className="flex items-center gap-1.5">
                <div className="flex">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={15} className="fill-[#D4A954] text-[#D4A954]" />
                  ))}
                </div>
                <span className="text-sm font-semibold text-[#0A1F1C]">4.9/5</span>
              </div>
              <span className="text-sm text-[#0A1F1C]/55">
                2,300+ businesses registered across Nigeria
              </span>
            </div>
          </motion.div>

          {/* ----- RIGHT: corporate photo with overlapping cards ----- */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 lg:pl-4"
          >
            <div className="relative mx-auto max-w-md lg:max-w-none">
              <div className="overflow-hidden flex  ">
                <img
                  src={ImgSided}
                  alt="Nigerian entrepreneur working at his business"
                  className="w-full object-cover "
                />
              </div>

              {/* Floating badge — top right */}
              <div className="absolute -top-5 right-4 flex items-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-lg shadow-[#0A1F1C]/10 sm:right-8">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500/10">
                  <ShieldCheck size={18} className="text-blue-500" />
                </span>
                <div className="leading-tight">
                  <p className="text-sm font-semibold text-[#0A1F1C]">CAC Verified</p>
                  <p className="text-xs text-[#0A1F1C]/55">Accredited agent</p>
                </div>
              </div>

              {/* Floating card — bottom left, overlapping */}
              <div className="absolute -bottom-7 left-4 w-[88%] max-w-xs rounded-2xl bg-white p-4 shadow-lg shadow-[#0A1F1C]/10 sm:left-[-1.5rem] sm:w-auto">
                <div className="flex items-center gap-3">
                  <div className="flex -space-x-2">
                    {["#373461", "#D4A954", "#0A1F1C"].map((c, i) => (
                      <span
                        key={i}
                        className="h-8 w-8 rounded-full border-2 border-white"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <div className="leading-tight">
                    <p className="text-sm font-semibold text-[#0A1F1C]">
                      Registered this week
                    </p>
                    <p className="text-xs text-[#0A1F1C]/55">147 new businesses</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>
    </div>

    {registerOpen && (
      <RegisterModal
        entity={DEFAULT_ENTITY}
        initialQuery={businessName}
        initialStep={modalStep}
        onClose={() => setRegisterOpen(false)}
      />
    )}
    </>
  );
}