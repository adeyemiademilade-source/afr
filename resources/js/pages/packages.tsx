import { Head, usePage } from "@inertiajs/react";
import { withDefaults } from "@/lib/section-content";
import { useMemo, useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Check, X, ArrowRight, Phone, ChevronDown, Star, Clock, CheckCircle2, ShoppingBag } from "lucide-react";
import ScrollMeter from "@/components/ui/scroll-meter";
import Header3 from "@/components/ui/header-3";
import CTAFooter from "@/components/ui/cta-footer";
import OrderModal from "@/components/ui/order-modal";
import QuoteRequestModal from "@/components/ui/quote-request-modal";
import BookCallModal from "@/components/ui/book-call-modal";
import { buildPackageSnapshot, OrderWizardSnapshot } from "@/components/order-wizard";
import {
  accentForIndex,
  iconForFeature,
  billingCycleLabel,
  ctaForPackage,
  formatNaira,
  buildComparisonGroups,
  distinctBillingCycles,
  packageServiceLabels,
  groupServicesByType,
} from "@/lib/package-display";
import { addPackageToCart, isPackageInCart, onCartChange } from "@/lib/cart";
import CartSearchGate, { CartChecks, packageSearchRequirements, requiresSearch } from "@/components/client/cart-search-gate";

/**
 * Formation — Packages Page
 * Package cards, feature comparison table, and the add-on marketplace are
 * all driven by live catalog props with responsive layout fixes and scroll-triggered animations.
 */

interface ServiceType {
  id: number;
  name: string;
  slug?: string;
  sort_order?: number;
}

interface IntakeQuestion {
  key: string;
  label: string;
  type: "text" | "textarea" | "select";
  options?: string[];
}

interface PackageService {
  id: number;
  reference: string;
  name: string;
  description: string | null;
  price: number;
  service_type?: ServiceType | null;
}

interface Package {
  id: number;
  reference: string;
  name: string;
  tagline: string | null;
  description: string | null;
  photo_url: string | null;
  price: number;
  billing_cycle: string;
  turnaround_estimate: string | null;
  features: string[];
  is_featured: boolean;
  sort_order: number;
  computed_services_total: number;
  savings_amount: number;
  savings_percent: number;
  services: PackageService[];
  // The rest come from Package::$appends (see app/Models/Package.php) —
  // needed by buildPackageSnapshot() (order-wizard.tsx) to work out
  // which step a "Get started" click should land the wizard on.
  service_type: string;
  name_search_entity_type: string | null;
  needs_domain_search: boolean;
  intake_questions: unknown[];
  intake_required_documents: { type: string; label: string; required?: boolean }[];
}

interface AddonService {
  id: number;
  name: string;
  description: string | null;
  price: number;
  service_type?: ServiceType | null;
  // From Service::$appends (see app/Models/Service.php) — needed to
  // collect answers per selected service in the quote-request modal.
  intake_questions: IntakeQuestion[];
}

interface PackagesPageProps {
  packages: Package[];
  services: AddonService[];
  sections?: {
    hero?: { eyebrow?: string; title?: string; subtitle?: string };
  };
}

// Animation Variants
const fadeInUp = {
  hidden: { opacity: 0, y: 25 },
  visible: { 
    opacity: 1, 
    y: 0, 
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } 
  }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.05
    }
  }
};

const DEFAULT_LABELS = {
  inCartLabel: "In cart",
  addToCartLabel: "Add to cart",
  feesNote: "All statutory fees included · No hidden charges",
  emptyMessage: "No packages are available right now — check back soon.",
  allFeesLabel: "All fees included",
  customQuoteLabel: "Get custom quote",
  selectedSuffix: "selected",
  addonsHint: "Select the services you're interested in and click \"Get custom quote\" — our team will respond within one business day with a tailored proposal.",
  faqEyebrow: "Common questions",
};

const DEFAULT_HELP_CTA = {
  title: "Not sure which package to choose?",
  body: "Book a free 15-minute advisory call and our team will recommend the right option for your business stage and goals.",
  buttonLabel: "Book a free call",
};

const DEFAULT_FAQ_ITEMS: { q: string; a: string }[] = [
  {
    "q": "Are all statutory fees included?",
    "a": "Yes. Every Formation package includes all statutory filing fees, government charges, and courier delivery costs. The price you see is the price you pay."
  },
  {
    "q": "Can I upgrade my package later?",
    "a": "Absolutely. You can upgrade to a higher package at any time — you'll only pay the difference. Our team handles the additional filings on your behalf."
  },
  {
    "q": "What documents do I need to provide?",
    "a": "A valid government-issued ID (National ID, international passport, or driver's licence) and a recent utility bill for each director. For company registrations, we'll guide you through everything."
  },
  {
    "q": "How do I receive my documents?",
    "a": "Scanned copies are emailed immediately upon approval. Original certificates are couriered to your specified address within 3–5 working days of issuance."
  },
  {
    "q": "What happens if my application is rejected?",
    "a": "We refile at no additional charge in the event of a rejection due to name conflict or documentation issues. Our compliance rate is above 98%."
  },
  {
    "q": "Do you offer ongoing compliance support?",
    "a": "Yes — annual returns filing, change of directors, and regulatory filings are all available as add-ons through the services marketplace above."
  }
];

/** Admin-editable labels (Website pages > Packages > "labels"), shared by the card components below. */
function usePackageLabels() {
  const { sections } = usePage().props as any;
  return withDefaults(DEFAULT_LABELS, sections?.labels);
}

function SectionEyebrow({ light, label }: { light?: boolean; label: string }) {
  return (
    <div className="flex items-center justify-center max-w-full gap-2 mb-4">
      <span className={`h-px w-6 sm:w-8 ${light ? "bg-white/20" : "bg-gray-300"}`} />
      <span className={`text-[11px] sm:text-xs font-semibold uppercase tracking-widest ${light ? "text-white/40" : "text-gray-400"}`}>
        {label}
      </span>
      <span className={`h-px w-6 sm:w-8 ${light ? "bg-white/20" : "bg-gray-300"}`} />
    </div>
  );
}

function CellTick({ value }: { value: boolean }) {
  if (value) return <Check size={16} strokeWidth={2.5} className="mx-auto" style={{ color: "#ffffff" }} />;
  return <X size={15} strokeWidth={2} className="mx-auto text-white/18" />;
}

/**
 * "Add to cart" for a package — same component/flow as service-detail.tsx's
 * AddToCartButton, and deliberately a SEPARATE path from "Get started"
 * below rather than a replacement for it:
 *   - "Get started" → the existing OrderWizard (OrderModal): collects
 *     name/domain availability + every bundled service's intake
 *     questions up front, then pays. Best when the visitor is ready to
 *     commit to this one package right now.
 *   - "Add to cart" → resources/js/lib/cart.js: no login needed to add,
 *     browse more of the site, then check out from /cart whenever
 *     ready (same "add freely as a guest" flow services already use).
 *     Checkout order is add to cart → log in / create an account →
 *     pay → answer intake questions afterward, in the client portal
 *     (CartController::checkout()/intake() — see that controller's
 *     doc comment for the full mechanics). A cart holds at most one
 *     package at a time (see cart.js's doc comment for why), so adding
 *     a second package here replaces whichever one was already in it.
 *   - A package that needs a business-name or domain check can only be
 *     added WITH that check (the server refuses it otherwise), so this
 *     button opens CartSearchGate first — name and domain are settled
 *     before payment, never asked again afterwards.
 */
function AddPackageToCartButton({ pkg, isFeatured, color }: { pkg: Package; isFeatured: boolean; color: string }) {
  const [added, setAdded] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const L = usePackageLabels();
  const requirements = packageSearchRequirements(pkg);

  useEffect(() => {
    setAdded(isPackageInCart(pkg.id));
    return onCartChange(() => setAdded(isPackageInCart(pkg.id)));
  }, [pkg.id]);

  function addWith(checks: CartChecks = {}) {
    setGateOpen(false);
    setAddError(null);
    addPackageToCart(pkg.id, checks.domain ?? null, checks.name ?? null, (message: string) => setAddError(message));
  }

  return (
    <>
    <button
      type="button"
      disabled={added}
      onClick={() => (requiresSearch(requirements) ? setGateOpen(true) : addWith())}
      className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl border py-3 sm:py-3.5 text-[13.5px] sm:text-[14px] font-semibold transition-all active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
      style={
        added
          ? { background: "transparent", color: isFeatured ? "rgba(255,255,255,0.45)" : "rgba(10,31,28,0.4)", borderColor: isFeatured ? "rgba(255,255,255,0.15)" : "rgba(10,31,28,0.12)" }
          : { background: "transparent", color: isFeatured ? "#ffffff" : color, borderColor: isFeatured ? "rgba(255,255,255,0.35)" : color + "55" }
      }
    >
      {added ? (
        <>
          <CheckCircle2 size={14} /> {L.inCartLabel}
        </>
      ) : (
        <>
          <ShoppingBag size={14} /> {L.addToCartLabel}
        </>
      )}
    </button>
    {addError && (
      <p role="alert" className="mt-2 text-center text-[12.5px] font-medium text-[#B3401F]">
        {addError}
      </p>
    )}
    {gateOpen && (
      <CartSearchGate title={pkg.name} requirements={requirements} onConfirm={addWith} onClose={() => setGateOpen(false)} />
    )}
    </>
  );
}

function PackageCard({ pkg, index, onGetStarted }: { pkg: Package; index: number; onGetStarted: (pkg: Package) => void }) {
  const isFeatured = pkg.is_featured;
  const L = usePackageLabels();
  const color = accentForIndex(index);
  const number = String(index + 1).padStart(2, "0");

  return (
    <motion.div
      variants={fadeInUp}
      className="relative flex flex-col overflow-hidden rounded-3xl transition-all duration-300 hover:-translate-y-1 h-full"
      style={{
        background: isFeatured ? "#373461" : "#FFFFFF",
        border: isFeatured ? "none" : "1px solid rgba(10,31,28,0.09)",
        boxShadow: isFeatured ? "0 24px 64px rgba(10,31,28,0.35)" : "0 4px 24px rgba(10,31,28,0.06)",
      }}
    >
      {/* Photo banner */}
      <div className="relative h-40 sm:h-44 overflow-hidden shrink-0">
        {pkg.photo_url ? (
          <img src={pkg.photo_url} alt={pkg.name} className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full" style={{ background: `linear-gradient(135deg, ${color} 0%, #111025 100%)` }} />
        )}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: isFeatured
              ? "linear-gradient(to top, #373461 0%, rgba(10,31,28,0.3) 60%, transparent 100%)"
              : `linear-gradient(to top, ${color}CC 0%, transparent 60%)`,
          }}
        />
        <span
          className="absolute bottom-4 left-5 font-serif text-4xl sm:text-5xl font-bold leading-none select-none"
          style={{ color: "rgba(255,255,255,0.12)" }}
        >
          {number}
        </span>
        {isFeatured && (
          <span className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-[#D4A954] px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-[#373461]">
            <Star size={10} className="fill-current" /> Most popular
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-6 sm:p-7">
        {/* Header */}
        <div className="mb-5">
          <p className="text-[11px] font-bold uppercase tracking-widest mb-1" style={{ color: isFeatured ? "#999999" : color + "99" }}>
            Package {number}
          </p>
          <h3 className="font-serif text-xl sm:text-2xl font-semibold leading-tight" style={{ color: isFeatured ? "#ffffff" : "#373461" }}>
            {pkg.name}
          </h3>
          {pkg.tagline && (
            <p className="mt-0.5 text-[13px] sm:text-[14px] italic" style={{ color: isFeatured ? "rgba(255,255,255,0.50)" : "rgba(10,31,28,0.50)" }}>
              {pkg.tagline}
            </p>
          )}
        </div>

        {/* Price */}
        <div className="mb-2 flex items-end gap-2">
          <span className="font-serif text-3xl sm:text-4xl font-bold leading-none" style={{ color: isFeatured ? "#ffffff" : "#373461" }}>
            {formatNaira(pkg.price)}
          </span>
          <p className="mb-1 text-[11px]" style={{ color: isFeatured ? "rgba(255,255,255,0.35)" : "rgba(10,31,28,0.35)" }}>
            {billingCycleLabel(pkg.billing_cycle)}
          </p>
        </div>

        {/* Real savings */}
        {pkg.savings_amount > 0 && (
          <p className="mb-4 text-xs sm:text-[12.5px] font-semibold" style={{ color: isFeatured ? "#D4A954" : "#373461" }}>
            <span className="line-through opacity-50 mr-1.5">{formatNaira(pkg.computed_services_total)}</span>
            Save {formatNaira(pkg.savings_amount)} ({pkg.savings_percent}%)
          </p>
        )}

        {/* Turnaround */}
        {pkg.turnaround_estimate && (
          <div className="mb-5 flex items-center gap-2 rounded-xl px-3.5 py-2" style={{ background: color + (isFeatured ? "22" : "10") }}>
            <Clock size={13} style={{ color }} />
            <span className="text-[12px] font-semibold" style={{ color }}>
              Est. turnaround: {pkg.turnaround_estimate}
            </span>
          </div>
        )}

        {pkg.description && (
          <p className="mb-5 text-[13px] leading-relaxed" style={{ color: isFeatured ? "rgba(255,255,255,0.60)" : "rgba(10,31,28,0.60)" }}>
            {pkg.description}
          </p>
        )}

        {/* Features list */}
        <div className="mb-6 flex-1">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: isFeatured ? "rgba(255,255,255,0.30)" : "rgba(10,31,28,0.30)" }}>
            What's included
          </p>
          <ul className="space-y-2.5">
            {packageServiceLabels(pkg).map((label) => {
              const Icon = iconForFeature(label);
              return (
                <li key={label} className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg" style={{ background: color + (isFeatured ? "25" : "12") }}>
                    <Icon size={13} style={{ color: isFeatured ? "#ffffff" : color }} />
                  </span>
                  <span className="text-[13px] leading-snug" style={{ color: isFeatured ? "rgba(255,255,255,0.75)" : "rgba(10,31,28,0.70)" }}>
                    {label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* CTA */}
        <button
          onClick={() => onGetStarted(pkg)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 sm:py-4 text-[14px] sm:text-[15px] font-semibold transition-all hover:opacity-90 active:scale-[0.98] cursor-pointer"
          style={isFeatured ? { background: "transparent", color: "#ffffff", border: "1px solid #ffffff" } : { background: color, color: "#ffffff" }}
        >
          {ctaForPackage(pkg)}
          <ArrowRight size={15} />
        </button>
        <AddPackageToCartButton pkg={pkg} isFeatured={isFeatured} color={color} />
        <p className="mt-2.5 text-center text-[11px]" style={{ color: isFeatured ? "rgba(255,255,255,0.25)" : "rgba(10,31,28,0.30)" }}>
          {L.feesNote}
        </p>
      </div>
    </motion.div>
  );
}

export default function PackagesPage({ packages, services, sections }: PackagesPageProps) {
  const L = withDefaults(DEFAULT_LABELS, sections?.labels);
  const helpCta = withDefaults(DEFAULT_HELP_CTA, sections?.help_cta);
  const faqItems = sections?.faq_items?.items?.length ? sections.faq_items.items : DEFAULT_FAQ_ITEMS;
  const hero = sections?.hero;

  const DEFAULT_PACKAGES_HEADING = {
    eyebrow: 'Choose your package',
    title: 'One price. Everything included.',
    subtitle: "Every Formation package includes all statutory fees, courier delivery of your documents, and free lifetime customer support — no surprises, no add-ons you didn't agree to.",
  };
  const packagesHeading = sections?.packages_heading?.title ? sections.packages_heading : DEFAULT_PACKAGES_HEADING;

  const DEFAULT_COMPARISON_HEADING = {
    eyebrow: 'Compare packages',
    title: 'Full feature comparison',
    subtitle: 'Every included service across all packages — grouped by category.',
  };
  const comparisonHeading = sections?.comparison_heading?.title ? sections.comparison_heading : DEFAULT_COMPARISON_HEADING;

  const DEFAULT_ADDONS_HEADING = {
    eyebrow: 'Services marketplace',
    title: 'Need something more?',
    subtitle: 'Every business is different. Customise your package by adding any of the services below — our team will build a bespoke quote tailored to your exact needs.',
  };
  const addonsHeading = sections?.addons_heading?.title ? sections.addons_heading : DEFAULT_ADDONS_HEADING;

  const [compareOpen, setCompareOpen] = useState(false);
  const [selectedAddons, setSelectedAddons] = useState<number[]>([]);
  const [cycleFilter, setCycleFilter] = useState<string | null>(null);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderSeed, setOrderSeed] = useState<OrderWizardSnapshot | null>(null);

  // "Get started" on a package card — skips the wizard's intro/catalog
  // steps entirely and opens it straight on whatever step comes after
  // this package is selected (name-search, package-questions, or
  // review), same as if the client had picked it from the catalog step
  // themselves. See buildPackageSnapshot()'s doc comment.
  function startPackageOrder(pkg: Package) {
    setOrderSeed(buildPackageSnapshot(pkg));
    setOrderModalOpen(true);
  }

  const availableCycles = useMemo(() => distinctBillingCycles(packages), [packages]);
  const visiblePackages = useMemo(
    () => (cycleFilter ? packages.filter((p) => p.billing_cycle === cycleFilter) : packages),
    [packages, cycleFilter]
  );
  const compareGroups = useMemo(() => buildComparisonGroups(visiblePackages), [visiblePackages]);
  const totalFeatureRows = compareGroups.reduce((a, g) => a + g.rows.length, 0);

  function toggleAddon(id: number) {
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]));
  }

  const selectedServiceObjects = useMemo(
    () => services.filter((s) => selectedAddons.includes(s.id)),
    [services, selectedAddons]
  );
  const selectedAddonNames = selectedServiceObjects.map((s) => s.name);
  const serviceGroups = useMemo(() => groupServicesByType(services), [services]);

  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [bookCallOpen, setBookCallOpen] = useState(false);

  return (
    <>
      <Head title="Business Packages - DAS Formation">
        <link rel="preconnect" href="https://fonts.bunny.net" />
        <link href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600" rel="stylesheet" />
      </Head>
      <div className="font-sans antialiased bg-white overflow-x-hidden">
        <ScrollMeter containerRef={null} />
        <Header3 />

        {hero?.title && (
          <section className="mx-auto max-w-3xl px-4 pt-14 pb-2 text-center sm:px-6 sm:pt-20 lg:px-10">
            {hero.eyebrow && <SectionEyebrow label={hero.eyebrow} />}
            <h1 className="font-serif text-2xl text-[#373461] sm:text-3xl md:text-4xl font-bold sm:font-semibold">{hero.title}</h1>
            {hero.subtitle && (
              <p className="mx-auto mt-3 max-w-xl text-sm text-[#373461]/65 sm:text-[15px]">{hero.subtitle}</p>
            )}
          </section>
        )}

        {/* ════════════════════════════
            PACKAGE CARDS
        ════════════════════════════ */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={fadeInUp}
            className="mb-8 text-center"
          >
            <SectionEyebrow label={packagesHeading.eyebrow} />
            <h2 className="font-serif text-2xl sm:text-3xl md:text-4xl text-[#373461] font-bold sm:font-semibold">{packagesHeading.title}</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm sm:text-[15px] text-[#373461]/65 px-2">
              {packagesHeading.subtitle}
            </p>

            {availableCycles.length > 1 && (
              <div className="mt-8 sm:mt-10 inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-gray-300/40 shadow-xs bg-white p-1 max-w-full">
                <button
                  onClick={() => setCycleFilter(null)}
                  className="rounded-full px-4 sm:px-5 py-2 text-xs sm:text-[14px] font-semibold transition-all duration-200 cursor-pointer"
                  style={{ background: cycleFilter === null ? "#373461" : "transparent", color: cycleFilter === null ? "#ffffff" : "#37346160" }}
                >
                  All packages
                </button>
                {availableCycles.map((cycle) => (
                  <button
                    key={cycle}
                    onClick={() => setCycleFilter(cycle)}
                    className="rounded-full px-4 sm:px-5 py-2 text-xs sm:text-[14px] font-semibold capitalize transition-all duration-200 cursor-pointer"
                    style={{ background: cycleFilter === cycle ? "#373461" : "transparent", color: cycleFilter === cycle ? "#ffffff" : "#37346160" }}
                  >
                    {billingCycleLabel(cycle)}
                  </button>
                ))}
              </div>
            )}
          </motion.div>

          {visiblePackages.length === 0 ? (
            <p className="text-center text-[14px] text-[#373461]/50 py-12">{L.emptyMessage}</p>
          ) : (
            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={staggerContainer}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8 items-stretch"
            >
              {visiblePackages.map((pkg, i) => (
                <PackageCard key={pkg.id} pkg={pkg} index={i} onGetStarted={startPackageOrder} />
              ))}
            </motion.div>
          )}

          {/* Unsure CTA */}
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={fadeInUp}
            className="mt-8 flex flex-col items-center gap-4 rounded-2xl border border-[#373461]/10 bg-white p-6 sm:px-8 sm:py-6 text-center shadow-xs sm:flex-row sm:justify-between sm:text-left"
          >
            <div>
              <p className="font-semibold text-[#373461] text-base sm:text-lg">{helpCta.title}</p>
              <p className="mt-1 text-xs sm:text-[14px] text-[#373461]/60">
                {helpCta.body}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBookCallOpen(true)}
              className="shrink-0 flex items-center justify-center w-full sm:w-auto gap-2 rounded-full border border-[#373461]/30 bg-[#373461]/5 px-6 py-3 text-xs sm:text-[14px] font-semibold text-[#373461] transition-all hover:bg-[#373461]/10"
            >
              <Phone size={14} /> {helpCta.buttonLabel}
            </button>
          </motion.div>
        </section>

        {/* ════════════════════════════
            FULL FEATURE COMPARISON TABLE
        ════════════════════════════ */}
        <section id="comparison" className="bg-gradient-to-r from-[#272544] to-[#111025]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={fadeInUp}
            >
              <SectionEyebrow light label={comparisonHeading.eyebrow} />
              <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-white sm:text-4xl font-bold sm:font-semibold">{comparisonHeading.title}</h2>
                  <p className="mt-2 max-w-xl text-xs sm:text-[15px] text-white/50">{comparisonHeading.subtitle}</p>
                </div>
                <button
                  onClick={() => setCompareOpen((v) => !v)}
                  className="flex shrink-0 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs sm:text-[13px] font-semibold text-white/75 transition-all hover:border-white/30 hover:text-white cursor-pointer"
                >
                  <ChevronDown size={15} className="transition-transform duration-300" style={{ transform: compareOpen ? "rotate(180deg)" : "rotate(0)" }} />
                  {compareOpen ? "Collapse" : "Expand"} full table
                </button>
              </div>

              {/* Scroll Container for comparison matrix */}
              <div className="overflow-x-auto rounded-t-2xl border border-white/10">
                <div
                  className="grid min-w-[640px] border-b border-white/10 bg-white/5"
                  style={{ gridTemplateColumns: `1.6fr repeat(${visiblePackages.length}, 1fr)` }}
                >
                  <div className="px-5 py-4" />
                  {visiblePackages.map((pkg, i) => (
                    <div key={pkg.id} className="border-l border-white/10 px-4 py-4 text-center">
                      <p className="font-serif text-[15px] font-semibold text-white">{pkg.name}</p>
                      <p className="mt-0.5 text-[12px] font-semibold" style={{ color: pkg.is_featured ? "#D4A954" : accentForIndex(i) }}>
                        {formatNaira(pkg.price)}
                      </p>
                      {pkg.is_featured && (
                        <span className="mt-1.5 inline-block rounded-full bg-[#D4A954] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#373461]">
                          Popular
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                <div style={{ display: "grid", gridTemplateRows: compareOpen ? "1fr" : "0fr", transition: "grid-template-rows 0.4s ease" }}>
                  <div style={{ overflow: "hidden" }}>
                    <div className="min-w-[640px]">
                      {compareGroups.map((group) => (
                        <div key={group.heading}>
                          <div
                            className="grid border-b border-white/5 bg-white/[0.03]"
                            style={{ gridTemplateColumns: `1.6fr repeat(${visiblePackages.length}, 1fr)` }}
                          >
                            <div className="px-5 py-3">
                              <p className="text-[10px] font-bold uppercase tracking-widest text-white/35">{group.heading}</p>
                            </div>
                            {visiblePackages.map((pkg) => (
                              <div key={pkg.id} className="border-l border-white/5 px-4 py-3" style={{ background: pkg.is_featured ? "rgba(212,169,84,0.04)" : "transparent" }} />
                            ))}
                          </div>
                          {group.rows.map((row, ri) => (
                            <div
                              key={row.label}
                              className="grid border-b border-white/5 last:border-0"
                              style={{
                                gridTemplateColumns: `1.6fr repeat(${visiblePackages.length}, 1fr)`,
                                background: ri % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)",
                              }}
                            >
                              <div className="px-5 py-3 text-xs sm:text-[13px] text-white/60">{row.label}</div>
                              {row.values.map((val, ci) => (
                                <div
                                  key={ci}
                                  className="flex items-center justify-center border-l border-white/5 px-4 py-3"
                                  style={{ background: visiblePackages[ci].is_featured ? "rgba(212,169,84,0.04)" : "transparent" }}
                                >
                                  <CellTick value={val} />
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid min-w-[640px] border-t border-white/10 bg-white/5" style={{ gridTemplateColumns: `1.6fr repeat(${visiblePackages.length}, 1fr)` }}>
                  <div className="px-5 py-4 text-[12px] font-semibold text-white/30">{L.allFeesLabel}</div>
                  {visiblePackages.map((pkg, i) => (
                    <div key={pkg.id} className="flex items-center justify-center border-l border-white/10 px-4 py-4">
                      <button
                        onClick={() => startPackageOrder(pkg)}
                        className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-semibold transition-all hover:scale-105 cursor-pointer"
                        style={pkg.is_featured ? { background: "#D4A954", color: "#373461" } : { border: `1px solid ${accentForIndex(i)}50`, color: accentForIndex(i) }}
                      >
                        {ctaForPackage(pkg)} <ArrowRight size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {!compareOpen && (
                <p className="mt-3 text-center text-xs text-white/30">
                  Click "Expand full table" to compare all {totalFeatureRows} services across {visiblePackages.length} packages.
                </p>
              )}
            </motion.div>
          </div>
        </section>

        {/* ════════════════════════════
            SERVICES MARKETPLACE
        ════════════════════════════ */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={fadeInUp}
          >
            <SectionEyebrow label={addonsHeading.eyebrow} />
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#373461] sm:text-4xl font-bold sm:font-semibold">{addonsHeading.title}</h2>
                <p className="mt-2 max-w-xl text-xs sm:text-[15px] text-[#373461]/60">
                  {addonsHeading.subtitle}
                </p>
              </div>
              {selectedAddons.length > 0 && (
                <div className="shrink-0 flex items-center gap-3">
                  <span className="rounded-full bg-[#373461]/10 px-3 py-1 text-xs sm:text-[13px] font-semibold text-[#373461]">{selectedAddons.length} {L.selectedSuffix}</span>
                  <button onClick={() => setQuoteModalOpen(true)} className="flex items-center gap-1.5 rounded-full bg-[#373461] px-5 py-2.5 text-xs sm:text-[13px] font-semibold text-white transition hover:bg-[#09573F] cursor-pointer">
                    {L.customQuoteLabel} <ArrowRight size={13} />
                  </button>
                </div>
              )}
            </div>

            <div className="columns-1 gap-4 sm:columns-2 sm:gap-5 lg:columns-3 xl:columns-4">
              {serviceGroups.map((group) => (
                <div key={group.id} className="mb-4 break-inside-avoid rounded-2xl border border-[#373461]/10 bg-white p-4 sm:mb-5 sm:p-4.5">
                  <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#373461]/45">{group.title}</p>
                  <div className="flex flex-col gap-1">
                    {group.items.map((service) => {
                      const Icon = iconForFeature(service.name);
                      const isSelected = selectedAddons.includes(service.id);
                      const color = "#373461";
                      return (
                        <button
                          key={service.id}
                          onClick={() => toggleAddon(service.id)}
                          className="flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs sm:text-[13px] font-semibold transition-all duration-150 cursor-pointer"
                          style={{
                            background: isSelected ? color + "12" : "transparent",
                            borderColor: isSelected ? color : "transparent",
                            color: isSelected ? color : "rgba(10,31,28,0.70)",
                          }}
                        >
                          <Icon size={14} className="shrink-0" style={{ color: isSelected ? color : "rgba(10,31,28,0.40)" }} />
                          <span className="flex-1 truncate">{service.name}</span>
                          {isSelected && <Check size={12} strokeWidth={2.5} className="shrink-0" style={{ color }} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {selectedAddons.length > 0 && (
              <div className="mt-6 rounded-2xl border border-[#373461]/20 bg-[#373461]/5 px-6 py-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-[#373461]">
                      {selectedAddons.length} add-on{selectedAddons.length > 1 ? "s" : ""} selected
                    </p>
                    <p className="mt-0.5 text-xs sm:text-[13px] text-[#373461]/60">{selectedAddonNames.join(" · ")}</p>
                  </div>
                  <button onClick={() => setQuoteModalOpen(true)} className="shrink-0 flex items-center justify-center gap-2 rounded-full bg-[#373461] px-6 py-3 text-xs sm:text-[14px] font-semibold text-white transition hover:bg-[#09573F] cursor-pointer">
                    Request custom quote <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}

            <p className="mt-5 text-xs sm:text-[13px] text-[#373461]/45">
              {L.addonsHint}
            </p>
          </motion.div>
        </section>

        {/* ════════════════════════════
            FAQ STRIP
        ════════════════════════════ */}
        <section className="relative overflow-hidden bg-gradient-to-r from-gray-900 to-gray-800 text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-25 -bottom-80 h-[350px] w-[350px] sm:h-[420px] sm:w-[420px] rounded-full opacity-[0.08]"
            style={{ background: "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)" }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-32 -top-30 h-[350px] w-[350px] sm:h-[420px] sm:w-[420px] rounded-full opacity-[0.08]"
            style={{ background: "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)" }}
          />
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={fadeInUp}
            >
              <SectionEyebrow light label={L.faqEyebrow} />
            </motion.div>

            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={staggerContainer}
              className="grid grid-cols-1 gap-4 sm:gap-5 sm:grid-cols-2 lg:grid-cols-3"
            >
              {faqItems.map(({ q, a }: { q: string; a: string }) => (
                <motion.div key={q} variants={fadeInUp} className="rounded-2xl border border-white/10 bg-white/5 p-5 sm:p-6">
                  <p className="font-serif text-sm sm:text-base font-semibold text-white mb-2">{q}</p>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-white/60">{a}</p>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>
      </div>
      <CTAFooter />

      {orderModalOpen && (
        <OrderModal initialSnapshot={orderSeed} onClose={() => setOrderModalOpen(false)} />
      )}
      {quoteModalOpen && (
        <QuoteRequestModal services={selectedServiceObjects} onClose={() => setQuoteModalOpen(false)} />
      )}
      {bookCallOpen && <BookCallModal onClose={() => setBookCallOpen(false)} />}
    </>
  );
}