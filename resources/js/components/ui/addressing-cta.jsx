import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { router, usePage } from "@inertiajs/react";
import {
  MapPin,
  Mail,
  ArrowRight,
  BadgeCheck,
  ShieldCheck,
  Building2,
  Bell,
  ChevronRight,
  Star,
} from "lucide-react";

/* ─── Scroll-reveal helper ─────────────────────────────────────────── */
const revealUp = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
};

/**
 * Formation — Virtual Address CTA Section
 * Complements FormationHero.jsx — designed to sit directly below it.
 * Same design tokens: #373461 purple · #D4A954 gold · #0A1F1C near-black · #F7F5F0 cream
 * Layout: dark bg · photo left · copy right · reversed from hero for page rhythm
 */

const DEFAULT_LOCATIONS = [
  {
    id: "lagos",
    city: "Lagos",
    address: "14 Bourdillon Road, Ikoyi",
    state: "Lagos State",
    flag: "🏙️",
  },
  {
    id: "abuja",
    city: "Abuja",
    address: "Plot 1234, Aguiyi Ironsi Street, Maitama",
    state: "FCT, Abuja",
    flag: "🏛️",
  },
  {
    id: "ph",
    city: "Port Harcourt",
    address: "3 Stadium Road, GRA Phase 2",
    state: "Rivers State",
    flag: "⚓",
  },
];

const DEFAULT_MAIL_ITEMS = [
  { sender: "Federal Inland Revenue Service", label: "Tax notice", icon: "🏛️" },
  { sender: "First Bank of Nigeria", label: "Bank correspondence", icon: "🏦" },
  { sender: "Corporate Affairs Commission", label: "CAC renewal notice", icon: "📋" },
  { sender: "Zenith Bank Plc", label: "Account statement", icon: "💳" },
  { sender: "Nigeria Customs Service", label: "Import clearance", icon: "📦" },
];

const DEFAULT_ADDRESS_PERKS = [
  "Your home address stays completely private",
  "Mail scanned and emailed same business day",
  "Use our address on your CAC certificate",
  "Dedicated WhatsApp notifications per item",
];

const DEFAULT_STATS = [
  { value: "3", label: "Prime locations\nacross Nigeria" },
  { value: "24h", label: "Mail scan\nturnaround" },
  { value: "5,000+", label: "Businesses using\nour address" },
];

export default function VirtualAddressCTA({ content = {} }) {
  const LOCATIONS = content.locations?.length ? content.locations : DEFAULT_LOCATIONS;
  const MAIL_ITEMS = content.mailItems?.length ? content.mailItems : DEFAULT_MAIL_ITEMS;
  const ADDRESS_PERKS = content.perks?.length ? content.perks : DEFAULT_ADDRESS_PERKS;
  const STATS = content.stats?.length ? content.stats : DEFAULT_STATS;
  const eyebrow = content.eyebrow ?? "Virtual address service";
  const heading = content.heading ?? "A prestigious Nigerian address — without the office cost";
  const description =
    content.description ??
    "Keep your home address off public CAC records. Get a prime business address in Lagos, Abuja, or Port Harcourt, with every letter scanned and in your inbox the same day.";
  const mailReceivedLabel = content.mailReceivedLabel ?? "New mail received";
  const mailStatusText = content.mailStatusText ?? "Scanned · Forwarded to your email";
  const mailTimeText = content.mailTimeText ?? "Just now";
  const primaryCtaLabel = content.primaryCtaLabel ?? "Get my {city} address";
  const secondaryCtaLabel = content.secondaryCtaLabel ?? "See all packages";

  const { props: pageProps } = usePage();
  const [selectedLocation, setSelectedLocation] = useState(LOCATIONS[0]);
  const [activeMailIdx, setActiveMailIdx] = useState(0);
  const [mailVisible, setMailVisible] = useState(true);

  // The virtual-address offering is a single Package (service_type
  // "virtual_address" — see PackageSeeder's PKG-005), resolved from the
  // globally-shared `packages` prop. The CTA now links to that
  // package's own detail page rather than opening the order wizard.
  const virtualAddressPackage = (pageProps?.packages || []).find(
    (p) => p.service_type === "virtual_address"
  );

  function openVirtualAddressOrder() {
    router.visit(virtualAddressPackage?.slug ? "/packages/" + virtualAddressPackage.slug : "/packages");
  }

  function openGenericOrder() {
    router.visit("/services");
  }

  // Cycle through incoming mail items
  useEffect(() => {
    const interval = setInterval(() => {
      setMailVisible(false);
      setTimeout(() => {
        setActiveMailIdx((i) => (i + 1) % MAIL_ITEMS.length);
        setMailVisible(true);
      }, 400);
    }, 2800);
    return () => clearInterval(interval);
  }, []);

  const activeMail = MAIL_ITEMS[activeMailIdx];

  return (
    <>
    <section className="relative overflow-hidden bg-[#373461] font-sans antialiased" 
      style={{ 
        backgroundImage:
            "url('https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=80')",
        backgroundSize: "cover",
        backgroundPosition: "center",
       }}>
        <div className="absolute inset-0 bg-[#373461]/80" />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-10"
          style={{
            background:
              "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
          }}
        />
      {/* Decorative ring — mirrors hero's watermark motif, opposite corner */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-28 h-[480px] w-[480px] rounded-full opacity-[0.07]"
        style={{
          background:
            "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
        }}
      />
      {/* Faint grid texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(#D4A954 1px, transparent 1px), linear-gradient(90deg, #D4A954 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      <motion.div {...revealUp} className="items-center justify-center text-center relative z-10 mx-auto max-w-4xl px-6 py-10 lg:px-10 lg:py-14">
            <span className="inline-flex justify-center items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-blue-500">
                <MapPin size={13} />
                {eyebrow}
            </span>

            <h2 className="mt-5 font-serif text-[1.6rem] font-bold sm:font-normal leading-[1.15] tracking-tight text-center text-white sm:text-5xl lg:text-[3rem]">
                {heading}
            </h2>
      </motion.div>
      <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-6 lg:grid-cols-2 lg:gap-14 lg:px-10 pb-20 ">

        
        {/* ===== LEFT: Photo panel ===== */}
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="order-2 lg:order-1"
        >
          <div className="relative mx-auto max-w-md lg:max-w-none">

            {/* Main image */}
            <div className="overflow-hidden rounded-4xl shadow-2xl shadow-black/40">
              {/* <img
                src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=80"
                alt="Modern professional office space in Lagos Nigeria"
                className="h-[420px] w-full object-cover sm:h-[500px] lg:h-[560px]"
              /> */}
              {/* Dark overlay for legibility of overlapping cards */}
              
            </div>

            {/* Floating badge — top left: "Professional address" */}
            {/* <div className="absolute -left-3 -top-5 flex items-center gap-2.5 rounded-2xl bg-[#D4A954] px-4 py-3 shadow-xl shadow-black/30 sm:-left-6">
              <Building2 size={18} className="text-[#0A1F1C]" />
              <div className="leading-tight">
                <p className="text-sm font-semibold text-[#0A1F1C]">Professional Address</p>
                <p className="text-xs font-medium text-[#0A1F1C]/70">CAC-ready, fully legal</p>
              </div>
            </div> */}

            {/* Animated mail notification card. Note: this previously used
                -bottom-6/w-[88%] to overlap the hero photo above, but was
                missing the `absolute` class so those offsets never applied —
                and the photo itself is currently commented out. Rendering it
                as a normal-flow, full-width block keeps it correct on every
                screen size regardless of whether the photo comes back. */}
            <div className="w-full rounded-2xl bg-white p-4 shadow-xl shadow-black/30 ">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-blue-500" />
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0A1F1C]/50">
                    {mailReceivedLabel}
                  </span>
                </div>
                <Bell size={13} className="text-[#D4A954]" />
              </div>
              <div
                className="transition-all duration-300"
                style={{ opacity: mailVisible ? 1 : 0, transform: mailVisible ? "translateY(0)" : "translateY(6px)" }}
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F7F5F0] text-base">
                    {activeMail.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#0A1F1C]">
                      {activeMail.sender}
                    </p>
                    <p className="text-xs text-[#0A1F1C]/55">{activeMail.label}</p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#0A1F1C]/8 pt-2.5">
                <span className="text-xs text-[#0A1F1C]/45">{mailStatusText}</span>
                <span className="text-xs font-medium text-blue-500">{mailTimeText}</span>
              </div>
            </div>
            {/* CTA row */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4 sm:justify-start">
                <button
                  type="button"
                  onClick={openVirtualAddressOrder}
                  className="group flex items-center gap-2 rounded-full bg-blue-500 px-5 py-3 text-sm font-semibold text-white shadow-lg sm:px-6 sm:py-3.5 sm:text-[15px] shadow-blue-500/30 transition-all hover:bg-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/20"
                >
                {primaryCtaLabel.replace("{city}", selectedLocation.city)}
                <ArrowRight
                    size={16}
                    className="transition-transform group-hover:translate-x-0.5"
                />
                </button>
                <button type="button" onClick={openGenericOrder} className="flex items-center gap-1.5 text-[15px] font-medium text-white/60 transition-colors hover:text-white">
                {secondaryCtaLabel}
                <ChevronRight size={15} />
                </button>
            </div>
          </div>

        </motion.div>

        {/* ===== RIGHT: Copy + location picker + CTA ===== */}
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="order-1 max-w-xl lg:order-2"
        >

          {/* Eyebrow badge */}
          

          <p className="mt-3 text-[15px] leading-relaxed sm:mt-5 sm:text-[17px] text-white/65">
            {description}
          </p>

          {/* Location selector */}
          {/* <div className="mt-8">
            <p className="mb-3 text-sm font-semibold text-white/60">
              Choose your preferred city
            </p>
            <div className="flex flex-wrap gap-2.5">
              {LOCATIONS.map((loc) => (
                <button
                  key={loc.id}
                  onClick={() => setSelectedLocation(loc)}
                  className={`flex items-center gap-2 rounded-full border px-4 py-2 text-[14px] font-medium transition-all ${
                    selectedLocation.id === loc.id
                      ? "border-[#D4A954] bg-[#D4A954] text-[#0A1F1C]"
                      : "border-white/15 bg-white/5 text-white/70 hover:border-white/30 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span>{loc.flag}</span>
                  {loc.city}
                </button>
              ))}
            </div>

            
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-500/20">
                <MapPin size={16} className="text-blue-500" />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">
                  {selectedLocation.address}
                </p>
                <p className="mt-0.5 text-xs text-white/50">{selectedLocation.state}</p>
                <p className="mt-1.5 text-xs font-medium text-[#D4A954]">
                  Available from ₦12,000/year · CAC-compliant
                </p>
              </div>
            </div>
          </div> */}

          {/* Trust bullet points */}
          <ul className="mt-7 space-y-3">
            {ADDRESS_PERKS.map((perk) => (
              <li key={perk} className="flex items-start gap-2.5 text-[15px] text-white/70">
                <BadgeCheck size={18} className="mt-0.5 shrink-0 text-blue-500" />
                {perk}
              </li>
            ))}
          </ul>

          

          {/* Stats strip */}
          {/* <div className="mt-10 flex flex-wrap gap-6 border-t border-white/10 pt-8">
            {STATS.map((stat) => (
              <div key={stat.label}>
                <p className="font-serif text-2xl font-semibold text-[#D4A954]">{stat.value}</p>
                <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-white/45">
                  {stat.label}
                </p>
              </div>
            ))}
          </div> */}
        </motion.div>
      </div>
    </section>

    </>
  );
}