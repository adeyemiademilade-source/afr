import { formatMoney } from '@/lib/currency';
import { useMemo, useState } from "react";
import { router, usePage } from "@inertiajs/react";
import { motion } from "motion/react";
import {
  Globe2,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ChevronRight,
  Server,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import DomainSearchField from "@/components/client/domain-search-field";

/**
 * Formation — Domain Availability section. Sits right after
 * <BrandingSection /> on the welcome page — a website needs a domain,
 * so this reads as a continuation of that section.
 *
 * THEME — now matches VirtualAddressCTA (components/ui/addressing-cta.jsx)
 * exactly: the same deep purple (#373461) background with a photo
 * embedded behind it at low opacity via backgroundImage + a
 * `#373461/80` tint overlay on top (rather than the old flat
 * near-black #0A1F1C), plus the same corner radial-gradient and grid
 * texture decorations. Gold (#D4A954) stays as the accent color for
 * pricing/icons, consistent with the rest of the page.
 *
 * REDESIGN — structurally mirrors VirtualAddressCTA
 * (components/ui/addressing-cta.jsx): a centered eyebrow/heading, then a
 * two-column reveal-on-scroll layout (a "browser" mockup card on one
 * side, copy + pricing on the other) instead of the old single centered
 * column. Also adds real hosting-plan prices (Basic/Standard/Business —
 * see ServiceSeeder's "hosting tiers" block) pulled from the same
 * globally-shared `services` prop VirtualAddressCTA/OrderModal already
 * read (see HandleInertiaRequests::share()), so this never needs its
 * own controller/query.
 *
 * ADMIN-EDITABLE COPY — the eyebrow/heading/description, the "browser"
 * mockup's chrome label, the available/unavailable/empty-state copy,
 * the "Hosting plans" label + its disclaimer line, and the "See all
 * hosting & website services" link now come from a `content` prop —
 * the same pattern VirtualAddressCTA uses — sourced from the page's
 * `domain_search` section (see PageContentSeeder::seedHome() /
 * Admin > Website Pages > Home) instead of being hardcoded. Defaults
 * below match the original hardcoded copy exactly, so this renders
 * identically even on a page that has no `domain_search` section yet.
 * The hosting-plan prices/names and the "Domain & Hosting" bundle
 * card stay driven by the live `packages`/`services` props exactly as
 * before — those are catalog data (edited in Admin > Services /
 * Packages), not page copy, so they aren't part of `content`.
 *
 * WIZARD HAND-OFF — clicking "Register {domain}" no longer just nudges
 * a guest toward creating an account (the old design's only option,
 * since it had nowhere else to send a live search result). It now opens
 * the exact same OrderModal the header's "Order a service" button and
 * VirtualAddressCTA use, pre-seeded via order-wizard.tsx's
 * buildDomainSearchSnapshot() so the wizard mounts straight onto the
 * step that comes right after a successful domain-search check — the
 * "Domain & Hosting" package's intake questions (which is exactly where
 * its own hosting_plan Basic/Standard/Business dropdown lives — see
 * ServiceTypeIntakeSchemaSeeder's 'domain-hosting' entry) — instead of
 * making the client pick the package and re-run the same search a
 * second time inside the wizard. OrderModal's own "browse first, gate
 * at submit" design (see that file's doc comment) still applies
 * unchanged: a guest walks the rest of the wizard freely and is only
 * asked to sign in/up right at final submit, and header-3.jsx's
 * existing order_continue resume flow brings them straight back to this
 * same spot afterward — nothing extra was needed here for that part.
 *
 * A logged-in client's search still isn't attached to anything until
 * they click through — same reasoning as before: this block has no
 * order to attach a search to on its own, only the modal it can open.
 */

// The four yearly hosting tiers, cheapest first, matched by slug so a
// rename in the services catalogue (DASFORMATION_Service_Catalogue-new.docx:
// "Starter/Basic/Standard/Business Web Hosting (Yearly)") never silently
// empties this list. The slugs are the long-standing ones the admin hosting
// module also uses (Admin\HostingServiceController::SERVICE_SLUGS); names and
// prices shown come from the service rows, so they always match the catalogue.
const HOSTING_PLAN_SLUGS = [
  "basic-hosting", // Starter Web Hosting (Yearly)
  "standard-hosting", // Basic Web Hosting (Yearly)
  "standard-web-hosting", // Standard Web Hosting (Yearly)
  "business-hosting", // Business Web Hosting (Yearly)
];

function formatPrice(price) {
  if (price == null) return "Quote after assessment";
  return `${formatMoney(price)}`;
}

const revealUp = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
};

const DEFAULT_CONTENT = {
  eyebrow: "Domain Availability",
  heading: "Find the perfect domain for your brand",
  description:
    "Check availability instantly, then take it straight into a domain, hosting, and website bundle — no need to search twice.",
  browserLabel: "Check availability",
  availableSuffix: "is available.",
  continueNote:
    "Continues straight into the Domain & Hosting bundle — pick your hosting plan and site details next.",
  unavailableSuffix: "is already taken — try another extension or name.",
  emptyStateNote:
    "Free to check — register it as part of your website package once you find one you like.",
  bundleBlurb: "Domain registration, standard hosting, and website development — one bundle.",
  hostingPlansLabel: "Hosting plans",
  hostingDisclaimer:
    "Priced separately from the bundle above — its hosting is included in the flat package price.",
  linkLabel: "See all hosting & website services",
  linkHref: "/services",
};

export default function DomainSearchBlock({ content = {} }) {
  const c = { ...DEFAULT_CONTENT, ...content };
  const { props: pageProps } = usePage();
  const packages = pageProps?.packages ?? [];
  const services = pageProps?.services ?? [];

  const [domainResult, setDomainResult] = useState(null);

  // The bundle a successful search continues into — domain registration
  // + standard hosting + website development as one package (see
  // PackageSeeder's PKG-007). Matched by service_type rather than name
  // so a copy edit to "Domain & Hosting" elsewhere doesn't silently
  // break this lookup.
  const domainPackage = useMemo(
    () => packages.find((p) => p.service_type === "domain_registration") ?? null,
    [packages]
  );

  const hostingPlans = useMemo(
    () => HOSTING_PLAN_SLUGS.map((slug) => services.find((s) => s.slug === slug)).filter(Boolean),
    [services]
  );

  function registerDomain() {
    if (!domainResult?.available || !domainPackage) return;
    // Continue to the Domain & Hosting package's own detail page. The
    // already-checked domain rides along (?domain= plus the id of the
    // availability check, ?domain_search_id=) — the package page adds
    // both to the cart so checkout can save the domain without a re-check.
    const base = domainPackage.slug ? "/packages/" + domainPackage.slug : "/packages";
    const query = new URLSearchParams({ domain: domainResult.domain });
    if (domainResult.id) query.set("domain_search_id", String(domainResult.id));
    router.visit(`${base}?${query.toString()}`);
  }

  // Domain only (no hosting/website bundle): goes through the standalone
  // Domain Name Registration service's own page, with the same
  // already-checked domain carried along (plus its price, display only —
  // checkout re-verifies and prices it server-side).
  const domainOnlyService = services.find((s) => s.slug === "domain-name-registration") ?? null;

  function registerDomainOnly() {
    if (!domainResult?.available || !domainOnlyService) return;
    const query = new URLSearchParams({ domain: domainResult.domain });
    if (domainResult.id) query.set("domain_search_id", String(domainResult.id));
    if (domainResult.price != null) query.set("price", String(domainResult.price));
    router.visit(`/services/${domainOnlyService.slug}?${query.toString()}`);
  }

  return (
    <>
      <section
        className="relative overflow-hidden bg-[#373461] py-16 lg:py-20"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        {/* Deep-purple tint over the embedded photo — same treatment as
            VirtualAddressCTA so the image reads as part of the dark
            background rather than a standalone photo. */}
        <div className="absolute inset-0 bg-[#373461]/90" />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 h-[400px] w-[400px] opacity-[0.07]"
          style={{ background: "radial-gradient(circle at 70% 30%, #D4A954 0%, transparent 60%)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-28 h-[420px] w-[420px] rounded-full opacity-[0.07]"
          style={{
            background:
              "radial-gradient(circle, transparent 0%, transparent 55%, #D4A954 56%, #D4A954 58%, transparent 59%)",
          }}
        />
        {/* Faint grid texture — matches VirtualAddressCTA */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(#D4A954 1px, transparent 1px), linear-gradient(90deg, #D4A954 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        <div className="relative z-10 mx-auto max-w-7xl px-6 lg:px-10">
          <motion.div {...revealUp} className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#D4A954]">
              <Globe2 size={12} />
              {c.eyebrow}
            </span>
            <h2 className="mt-3 font-serif text-[1.6rem] font-bold text-white sm:mt-4 sm:text-4xl sm:font-semibold">
              {c.heading}
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm sm:mt-3 sm:text-[15px] leading-relaxed text-white/55">
              {c.description}
            </p>
          </motion.div>

          <div className="mt-12 grid grid-cols-1 items-start gap-10 lg:grid-cols-2 lg:gap-14">
            {/* ===== LEFT: live search "browser" mockup ===== */}
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="order-2 lg:order-1"
            >
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 shadow-2xl shadow-black/30">
                <div className="flex items-center gap-1.5 border-b border-white/10 bg-white/[0.03] px-4 py-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]/70" />
                  <span className="ml-2 text-[11px] font-medium text-white/35">
                    {c.browserLabel}
                  </span>
                </div>

                <div className="p-5">
                  <DomainSearchField resetKey="welcome-domain-search" onChange={setDomainResult} />

                  {domainResult?.available && (
                    <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#D4A954]/25 bg-[#D4A954]/10 p-3.5">
                      <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#D4A954]" />
                      <div className="min-w-0 text-[12.5px] text-white/70">
                        <span className="font-medium text-white">{domainResult.domain}</span><span>{" "}
                        {c.availableSuffix}</span>
                        <button
                          type="button"
                          onClick={registerDomain}
                          disabled={!domainPackage}
                          className="mt-3 flex items-center gap-1.5 rounded-lg bg-[#D4A954] px-3.5 py-2 text-[12.5px] font-semibold text-[#0A1F1C] transition hover:bg-[#c69a44] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Register {domainResult.domain}
                          <ArrowRight size={13} />
                        </button>
                        {domainOnlyService && (
                          <button
                            type="button"
                            onClick={registerDomainOnly}
                            className="mt-2 flex items-center gap-1.5 rounded-lg border border-white/20 px-3.5 py-2 text-[12.5px] font-semibold text-white/80 transition hover:border-white/40 hover:text-white"
                          >
                            Domain only (no hosting)
                            <ArrowRight size={13} />
                          </button>
                        )}
                        <p className="mt-2 text-[11.5px] text-white/40">{c.continueNote}</p>
                      </div>
                    </div>
                  )}

                  {domainResult && !domainResult.available && (
                    <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/10 bg-white/5 p-3.5">
                      <XCircle size={16} className="mt-0.5 shrink-0 text-white/40" />
                      <div className="text-[12.5px] text-white/60">
                        <span className="font-medium text-white">{domainResult.domain}</span>{" "}
                        {c.unavailableSuffix}
                      </div>
                    </div>
                  )}

                  {!domainResult && (
                    <p className="mt-3 text-[12px] text-white/35">{c.emptyStateNote}</p>
                  )}
                </div>
              </div>
            </motion.div>

            {/* ===== RIGHT: copy + hosting plan prices ===== */}
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="order-1 max-w-xl lg:order-2"
            >
              {domainPackage && (
                <div className="mb-6 flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D4A954]/15">
                    <Sparkles size={16} className="text-[#D4A954]" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{domainPackage.name}</p>
                    <p className="mt-0.5 text-xs text-white/50">{c.bundleBlurb}</p>
                    <p className="mt-1.5 text-sm font-semibold text-[#D4A954]">
                      {formatPrice(domainPackage.price)}
                    </p>
                  </div>
                </div>
              )}

              <p className="flex items-center gap-2 text-sm font-semibold text-white/60">
                <Server size={15} className="text-[#D4A954]" />
                {c.hostingPlansLabel}
              </p>

              <div className="mt-3 space-y-2.5">
                {hostingPlans.map((plan) => (
                  <div
                    key={plan.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-white">{plan.name}</p>
                      {plan.description && (
                        <p className="mt-0.5 truncate text-[12px] text-white/45">
                          {plan.description}
                        </p>
                      )}
                    </div>
                    <span className="ml-3 shrink-0 text-[13.5px] font-semibold text-[#D4A954]">
                      {formatPrice(plan.price)}
                    </span>
                  </div>
                ))}
              </div>

              <p className="mt-3 flex items-start gap-2 text-[12px] text-white/40">
                <ShieldCheck size={14} className="mt-0.5 shrink-0" />
                {c.hostingDisclaimer}
              </p>

              <a
                href={c.linkHref}
                className="mt-6 flex items-center gap-1.5 text-[14px] font-medium text-white/60 transition-colors hover:text-white"
              >
                {c.linkLabel}
                <ChevronRight size={15} />
              </a>
            </motion.div>
          </div>
        </div>
      </section>

    </>
  );
}