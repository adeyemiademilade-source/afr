import { Head, usePage } from "@inertiajs/react";
import { withDefaults } from "@/lib/section-content";
import { useCheckoutCopy, DEFAULT_CART_BUTTONS } from "@/lib/use-checkout-copy";
import React, { useEffect, useState } from "react";
import {
    ArrowRight,
    Check,
    ChevronDown,
    CheckCircle2,
    ChevronRight,
    Clock,
    CreditCard,
    MousePointerClick,
    Rocket,
    ShieldCheck,
    ShoppingCart,
    Star,
} from "lucide-react";
import Header3 from "@/components/ui/header-3";
import CTAFooter from "@/components/ui/cta-footer";
import ScrollMeter from "@/components/ui/scroll-meter";
import BookCallModal from "@/components/ui/book-call-modal";
import DomainSearchField, { DomainSearchResult } from "@/components/client/domain-search-field";
import { CatalogItem } from "@/components/order-wizard";
import { addPackageToCart, getCartDomain, getCartPackageName, isPackageInCart, onCartChange } from "@/lib/cart";
import CartSearchGate, {
    CartCheck,
    CartChecks,
    checksSatisfy,
    packageSearchRequirements,
    requiresSearch,
} from "@/components/client/cart-search-gate";
import { billingCycleLabel, ctaForPackage, formatNaira, iconForFeature } from "@/lib/package-display";

/**
 * Formation — Package detail page
 * The "Compare plans" group of the "Formation packages" nav menu (see
 * header-3.jsx's withLivePricing) links each package straight here,
 * same "menu item -> individual detail page" pattern the "Services" nav
 * dropdown already uses for services/{slug} (service-detail.tsx). Both
 * `pkg` and every entry in `related` are the same live `Package` rows
 * /packages (packages.tsx) already reads — PackageDetailController, no
 * separate copy of price/savings/services.
 *
 * Single scrollable column, same shape as service-detail.tsx / every
 * other marketing page — no persistent sidebar.
 *
 * "Add to cart" adds the package to the session cart (lib/cart.js — a
 * cart holds one package, so this replaces any package already in it),
 * exactly like the package cards on /packages.
 *
 * DOMAIN HAND-OFF — for a package that needs a domain
 * (needs_domain_search, e.g. Domain & Hosting) the page accepts
 * ?domain=example.com&domain_search_id=123 (the welcome-page domain
 * search sends both). That already-checked domain is shown here and
 * added to the cart with the package, and checkout saves it on the
 * order (CartController::checkout()) so the client isn't asked to
 * search again after paying.
 *
 * NAME / DOMAIN CHECKS ARE REQUIRED BEFORE THE CART — a package that
 * needs a domain (needs_domain_search) or a CAC business name
 * (name_search_entity_type) is only added together with that check; the
 * server refuses it otherwise. If the page doesn't already hold what the
 * package needs, "Add to cart" opens CartSearchGate to collect it (the
 * inline domain search below stays as a shortcut). Nothing about name or
 * domain is left to ask after payment.
 */

interface PackageServiceType {
    id: number;
    name: string;
    slug?: string;
}

interface PackageService {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    price: number | null;
    service_type?: PackageServiceType | null;
    pivot?: { price_override?: number | null; quantity?: number };
}

interface PackageBenefit {
    title: string;
    body: string;
}

interface PackageFaq {
    q: string;
    a: string;
}

interface PackageItem extends CatalogItem {
    reference: string;
    slug: string;
    tagline: string | null;
    photo_url: string | null;
    billing_cycle: string;
    turnaround_estimate: string | null;
    is_featured: boolean;
    computed_services_total: number;
    savings_amount: number;
    savings_percent: number;
    page_extras?: { benefits?: PackageBenefit[]; faqs?: PackageFaq[] } | null;
    services: PackageService[];
}

interface RelatedPackage {
    id: number;
    slug: string;
    name: string;
    tagline: string | null;
    price: number;
    billing_cycle: string;
    is_featured: boolean;
    computed_services_total: number;
    savings_amount: number;
    savings_percent: number;
}

/**
 * Generic across every package (Select → Checkout → Start using) — same
 * idea and wording as service-detail.tsx's PROCESS_STEPS, adjusted for
 * a bundled package rather than a single service.
 */
const DEFAULT_LABELS = {
    feesBadge: "All statutory fees included",
    supportBadge: "Free lifetime support",
    turnaroundPrefix: "Est. turnaround:",
    whyEyebrow: "Why this package",
    whyHeading: "What you get",
    stepsEyebrow: "How it works",
    stepsHeading: "Three simple steps",
    relatedEyebrow: "You may also like",
    relatedHeading: "Other packages",
    domainCheckedNote: "Availability already checked — you won't need to search again after payment.",
    domainOwnNote: "Marked as your own domain — our team will confirm access.",
    domainNotCheckedNote: "Not checked yet — we'll check it when you add this package to your cart.",
    domainHint: "Check a domain now — or choose \"I already own a domain\" when you add to cart.",
};

const PROCESS_STEPS = [
    {
        icon: MousePointerClick,
        title: "Choose this package",
        body: "Everything listed below is included at one flat price — no add-ons to pick individually, no surprises at checkout.",
    },
    {
        icon: CreditCard,
        title: "Checkout securely",
        body: "Pay online via Paystack in one transaction for the whole bundle. You'll get confirmation and next steps immediately.",
    },
    {
        icon: Rocket,
        title: "We start the work",
        body: "Your assigned advisor picks up every service in this package, keeps you updated at each stage, and hands over each completed deliverable as it's ready.",
    },
];

/** FAQ accordion item — identical pattern to service-detail.tsx's ServiceFaqItem. */
function PackageFaqItem({ faq, index, isOpen, onToggle }: { faq: PackageFaq; index: number; isOpen: boolean; onToggle: () => void }) {
    return (
        <div className={`border-b last:border-0 ${isOpen ? "border-[#0A1F1C]/10" : "border-[#0A1F1C]/6"}`}>
            <button
                onClick={onToggle}
                className="flex w-full items-start justify-between gap-3 py-4 sm:py-5 text-left"
                aria-expanded={isOpen}
            >
                <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
                    <span
                        className="mt-0.5 flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-full text-[9px] sm:text-[10px] font-bold"
                        style={{
                            background: isOpen ? "#37346118" : "rgba(10,31,28,0.06)",
                            color: isOpen ? "#373461" : "rgba(10,31,28,0.35)",
                        }}
                    >
                        {String(index + 1).padStart(2, "0")}
                    </span>
                    <span
                        className="text-[14px] sm:text-[15px] font-semibold leading-snug transition-colors"
                        style={{ color: isOpen ? "#0A1F1C" : "rgba(10,31,28,0.80)" }}
                    >
                        {faq.q}
                    </span>
                </div>
                <span
                    className="flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full transition-all duration-300"
                    style={{
                        background: isOpen ? "#373461" : "rgba(10,31,28,0.06)",
                        transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                    }}
                >
                    <ChevronDown size={14} className={isOpen ? "text-white" : "text-[#0A1F1C]/40"} />
                </span>
            </button>

            <div
                style={{
                    display: "grid",
                    gridTemplateRows: isOpen ? "1fr" : "0fr",
                    transition: "grid-template-rows 0.35s cubic-bezier(0.4, 0, 0.2, 1)",
                }}
            >
                <div style={{ overflow: "hidden" }}>
                    <div className="pb-4 sm:pb-5 pl-7 sm:pl-9 pr-1 sm:pr-2">
                        <p className="text-[13px] sm:text-[14px] leading-relaxed text-[#0A1F1C]/65">{faq.a}</p>
                    </div>
                </div>
            </div>
        </div>
    );
}

/** One included-service row under "What's included" — links to that service's own /services/{slug} page, same as service-detail.tsx's related services. */
function IncludedServiceRow({ service }: { service: PackageService }) {
    const Icon = iconForFeature(service.name);
    const unitPrice = service.pivot?.price_override ?? service.price;

    return (
        <a
            href={service.slug ? "/services/" + service.slug : "#"}
            className="group/row flex items-start justify-between gap-3 rounded-2xl border border-[#0A1F1C]/6 bg-white p-4 transition-colors hover:border-[#373461]/25 hover:bg-[#373461]/[0.03] sm:p-5"
        >
            <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#373461]/10">
                    <Icon size={16} className="text-[#373461]" />
                </span>
                <div className="min-w-0">
                    <p className="text-[14px] font-semibold leading-snug text-[#0A1F1C] group-hover/row:text-[#373461]">
                        {service.name}
                    </p>
                    {service.description && (
                        <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-[#0A1F1C]/55">{service.description}</p>
                    )}
                </div>
            </div>
            {unitPrice !== null && unitPrice !== undefined && (
                <span className="shrink-0 rounded-full bg-[#0A1F1C]/5 px-2.5 py-1 text-[12px] font-bold text-[#0A1F1C]/60">
                    {formatNaira(unitPrice)}
                </span>
            )}
        </a>
    );
}

function RelatedPackageCard({ pkg }: { pkg: RelatedPackage }) {
    return (
        <div className="flex flex-col rounded-3xl border border-[#0A1F1C]/8 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-[#0A1F1C]/14 hover:shadow-lg hover:shadow-[#0A1F1C]/5">
            {pkg.is_featured && (
                <span className="mb-2 inline-flex w-fit items-center gap-1 rounded-full bg-[#D4A954]/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#D4A954]">
                    <Star size={10} className="fill-current" /> Most popular
                </span>
            )}
            <a href={"/packages/" + pkg.slug} className="block">
                <h3 className="text-[15px] font-semibold leading-snug text-[#0A1F1C] hover:text-[#373461]">{pkg.name}</h3>
            </a>
            {pkg.tagline && <p className="mt-1 text-[12.5px] italic text-[#0A1F1C]/50">{pkg.tagline}</p>}
            <div className="mt-4 flex items-end gap-2">
                <span className="text-[18px] font-bold text-[#373461]">{formatNaira(pkg.price)}</span>
                <span className="mb-0.5 text-[11px] text-[#0A1F1C]/40">{billingCycleLabel(pkg.billing_cycle)}</span>
            </div>
            {pkg.savings_amount > 0 && (
                <p className="mt-1 text-[11.5px] font-semibold text-[#373461]">
                    <span className="mr-1 opacity-50 line-through">{formatNaira(pkg.computed_services_total)}</span>
                    Save {pkg.savings_percent}%
                </p>
            )}
            <a
                href={"/packages/" + pkg.slug}
                className="mt-4 flex items-center justify-center gap-1.5 rounded-full bg-[#373461]/8 px-3.5 py-2 text-[12.5px] font-semibold text-[#373461] transition-colors hover:bg-[#373461] hover:text-white"
            >
                View package <ArrowRight size={13} />
            </a>
        </div>
    );
}

export default function PackageDetailPage() {
    const { package: pkg, related, sections } = usePage().props as unknown as {
        package: PackageItem;
        related: RelatedPackage[];
        sections?: Record<string, any>;
    };
    const L = withDefaults(DEFAULT_LABELS, sections?.labels);
    const CB = useCheckoutCopy("cart_buttons", DEFAULT_CART_BUTTONS);
    const steps = PROCESS_STEPS.map((d, i) => withDefaults(d as Record<string, any>, sections?.steps?.items?.[i]) as typeof d);

    const [bookCallOpen, setBookCallOpen] = useState(false);
    const { url } = usePage();
    const needsDomain = Boolean(pkg.needs_domain_search);

    // Domain carried in from the welcome-page search (?domain=&domain_search_id=),
    // else whatever domain the cart already holds for this package.
    const [domain, setDomain] = useState<{ name: string; search_id: number | null; own?: boolean } | null>(() => {
        if (!needsDomain) return null;
        const params = new URL(url, "http://localhost").searchParams;
        const name = params.get("domain")?.trim().toLowerCase();
        if (name) {
            const id = Number(params.get("domain_search_id"));
            return { name, search_id: Number.isInteger(id) && id > 0 ? id : null };
        }
        return isPackageInCart(pkg.id) ? getCartDomain() : null;
    });
    const [changingDomain, setChangingDomain] = useState(false);

    // Business name already checked for this package (from the gate, or the cart).
    const requirements = packageSearchRequirements(pkg as any);
    // A name already proved available is handed over from the homepage search
    // modal as ?name=&name_search_id= — it rides into the cart with the
    // package and on to checkout, so it is never asked for again.
    const [nameCheck, setNameCheck] = useState<CartCheck | null>(() => {
        const params = new URL(url, "http://localhost").searchParams;
        const name = params.get("name")?.trim().replace(/\s+/g, " ");
        const id = Number(params.get("name_search_id"));
        if (name && name.length >= 3 && Number.isInteger(id) && id > 0) {
            return { name, search_id: id, own: false };
        }
        return isPackageInCart(pkg.id) ? getCartPackageName() : null;
    });
    const [gateOpen, setGateOpen] = useState(false);
    const [addError, setAddError] = useState<string | null>(null);
    const [inCart, setInCart] = useState(false);

    useEffect(() => {
        setInCart(isPackageInCart(pkg.id));
        return onCartChange(() => setInCart(isPackageInCart(pkg.id)));
    }, [pkg.id]);

    function onDomainChecked(result: DomainSearchResult | null) {
        if (result?.available) {
            setDomain({ name: result.domain, search_id: result.id });
            setChangingDomain(false);
        }
    }

    /** The domain on this page counts only once it's checked (search id) or declared as the client's own. */
    function currentChecks(): CartChecks {
        return {
            domain: needsDomain && domain && (domain.search_id || domain.own) ? { name: domain.name, search_id: domain.search_id, own: Boolean(domain.own) } : null,
            // Optional for packages with no name check of their own — the
            // server keeps it only when it verifies.
            name: nameCheck,
        };
    }

    function addWith(checks: CartChecks) {
        setGateOpen(false);
        setAddError(null);
        if (checks.domain) setDomain({ name: checks.domain.name, search_id: checks.domain.search_id, own: checks.domain.own });
        if (checks.name) setNameCheck(checks.name);
        addPackageToCart(pkg.id, checks.domain ?? null, checks.name ?? null, (message: string) => setAddError(message));
    }

    function handleAddToCart() {
        const checks = currentChecks();
        if (!requiresSearch(requirements) || checksSatisfy(requirements, checks)) {
            addWith(checks);
        } else {
            setGateOpen(true);
        }
    }
    const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

    const benefits = pkg.page_extras?.benefits ?? [];
    const faqs = pkg.page_extras?.faqs ?? [];
    const heroHighlights = benefits.slice(0, 3).map((b) => b.title);

    return (
        <>
            <Head title={`${pkg.name} - DAS Formation`} />

            <div className="font-sans antialiased bg-white min-h-screen overflow-x-hidden">
                <ScrollMeter containerRef={null} />
                <Header3 />

                {/* Hero — same two-column dark-gradient layout as
                    service-detail.tsx: copy + highlights on the left,
                    price/savings/CTA panel embedded in the hero on the
                    right. */}
                <section className="relative overflow-hidden bg-gradient-to-r from-[#18172b] to-[#0b0924]">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
                        <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-white/45">
                            <a href="/" className="hover:text-white/70">Home</a>
                            <ChevronRight size={12} />
                            <a href="/packages" className="hover:text-white/70">Packages</a>
                            <ChevronRight size={12} />
                            <span className="text-white/70 font-medium">{pkg.name}</span>
                        </div>

                        <div className="mt-6 grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:items-start">
                            {/* Left: name, tagline, description, highlights */}
                            <div>
                                {pkg.is_featured && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-[#D4A954]/40 bg-[#D4A954]/10 px-3 py-1 text-[12px] font-bold uppercase tracking-wide text-[#D4A954]">
                                        <Star size={11} className="fill-current" /> Most popular
                                    </span>
                                )}

                                <h1 className="mt-4 font-serif text-[1.75rem] sm:text-4xl lg:text-[2.75rem] leading-tight text-white font-bold sm:font-semibold">
                                    {pkg.name}
                                </h1>

                                {pkg.tagline && (
                                    <p className="mt-2 text-[15px] italic text-white/55">{pkg.tagline}</p>
                                )}

                                {pkg.description && (
                                    <p className="mt-4 text-[15px] sm:text-base leading-relaxed text-white/60 whitespace-pre-line">
                                        {pkg.description}
                                    </p>
                                )}

                                {heroHighlights.length > 0 ? (
                                    <ul className="mt-5 space-y-2 text-[13.5px] text-white/70">
                                        {heroHighlights.map((title, i) => (
                                            <li key={i} className="flex gap-2">
                                                <span className="text-[#C9A227]">✓</span> {title}
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <div className="mt-6 flex flex-wrap items-center gap-4 text-[13px] text-white/55">
                                        <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-white/70" /> {L.feesBadge}</span>
                                        <span className="flex items-center gap-1.5"><Clock size={14} className="text-white/70" /> {pkg.turnaround_estimate ? `${L.turnaroundPrefix} ${pkg.turnaround_estimate}` : L.supportBadge}</span>
                                    </div>
                                )}
                            </div>

                            {/* Right: price/savings panel */}
                            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 sm:p-7">
                                <p className="text-[12px] font-semibold uppercase tracking-wide text-white/40">Price</p>
                                <p className="mt-1 text-2xl font-semibold text-white sm:text-3xl">{formatNaira(pkg.price)}</p>
                                <p className="mt-0.5 text-[12.5px] text-white/40">{billingCycleLabel(pkg.billing_cycle)}</p>

                                {/* Price cut — struck-through total of the bundled
                                    services vs the flat package price (Package::
                                    savings_amount/savings_percent). */}
                                {pkg.savings_amount > 0 && (
                                    <p className="mt-3 text-[13px] font-semibold text-[#D4A954]">
                                        <span className="mr-1.5 text-white/35 line-through">{formatNaira(pkg.computed_services_total)}</span>
                                        Save {formatNaira(pkg.savings_amount)} ({pkg.savings_percent}%)
                                    </p>
                                )}

                                {pkg.turnaround_estimate && (
                                    <div className="mt-4 flex items-center gap-2 rounded-xl bg-white/5 px-3.5 py-2">
                                        <Clock size={13} className="text-white/60" />
                                        <span className="text-[12px] font-semibold text-white/70">
                                            {L.turnaroundPrefix} {pkg.turnaround_estimate}
                                        </span>
                                    </div>
                                )}

                                {nameCheck && (
                                    <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3.5">
                                        <p className="text-[11px] font-semibold uppercase tracking-wide text-white/40">Your company name</p>
                                        <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[14px] font-semibold text-white">
                                            <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
                                            <span className="min-w-0 truncate" title={nameCheck.name}>{nameCheck.name}</span>
                                        </p>
                                    </div>
                                )}

                                {needsDomain && (
                                    <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3.5">
                                        <p className="text-[11px] font-semibold uppercase tracking-wide text-white/40">{CB.yourDomainLabel}</p>
                                        {domain && !changingDomain ? (
                                            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                                                <span className="flex min-w-0 items-center gap-1.5 break-all text-[14px] font-semibold text-white">
                                                    <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
                                                    {domain.name}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => setChangingDomain(true)}
                                                    className="text-[12px] font-semibold text-[#D4A954] hover:underline"
                                                >
                                                    {CB.changeLabel}
                                                </button>
                                                <p className="w-full text-[11.5px] text-white/45">
                                                    {domain.search_id
                                                        ? L.domainCheckedNote
                                                        : domain.own
                                                          ? L.domainOwnNote
                                                          : L.domainNotCheckedNote}
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="mt-2">
                                                <DomainSearchField resetKey={`pkg-${pkg.id}`} onChange={onDomainChecked} theme="dark" />
                                                <p className="mt-2 text-[11.5px] text-white/40">
                                                    {L.domainHint}
                                                </p>
                                                {domain && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setChangingDomain(false)}
                                                        className="mt-2 text-[12px] font-semibold text-white/60 hover:underline"
                                                    >
                                                        {CB.keepLabel} {domain.name}
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div className="mt-5">
                                    {inCart ? (
                                        <div className="space-y-2">
                                            <div className="flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/10 px-6 py-3 text-[15px] font-semibold text-white/60">
                                                <CheckCircle2 size={15} /> {CB.inYourCartLabel}
                                            </div>
                                            {needsDomain && domain && domain.name !== getCartDomain()?.name && (
                                                <button
                                                    type="button"
                                                    onClick={handleAddToCart}
                                                    className="w-full rounded-full border border-[#C9A227]/50 px-6 py-2.5 text-[13.5px] font-semibold text-[#D4A954] transition-colors hover:bg-[#C9A227]/10"
                                                >
                                                    {CB.updateCartWithLabel} {domain.name}
                                                </button>
                                            )}
                                            <a
                                                href="/cart"
                                                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#C9A227] px-6 py-3 text-[15px] font-semibold text-[#18172b] shadow-sm transition-colors hover:bg-[#dab647]"
                                            >
                                                {CB.viewCartLabel} <ArrowRight size={15} />
                                            </a>
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={handleAddToCart}
                                            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#C9A227] px-6 py-3 text-[15px] font-semibold text-[#18172b] shadow-sm transition-colors hover:bg-[#dab647] active:scale-95"
                                        >
                                            <ShoppingCart size={15} /> {CB.addToCartLabel}
                                        </button>
                                    )}
                                </div>
                                {addError && (
                                    <p role="alert" className="mt-2 text-[12.5px] font-medium text-[#f4a58a]">
                                        {addError}
                                    </p>
                                )}
                                {gateOpen && (
                                    <CartSearchGate
                                        title={pkg.name}
                                        requirements={requirements}
                                        initial={currentChecks()}
                                        confirmLabel={inCart ? CB.updateCartLabel : CB.addToCartLabel}
                                        onConfirm={addWith}
                                        onClose={() => setGateOpen(false)}
                                    />
                                )}
                                <button
                                    type="button"
                                    onClick={() => setBookCallOpen(true)}
                                    className="mt-2.5 w-full rounded-full border border-white/15 px-6 py-2.5 text-[13.5px] font-semibold text-white/80 transition-colors hover:bg-white/5"
                                >
                                    {CB.talkToAdvisorLabel}
                                </button>
                                <p className="mt-3 text-center text-[11px] text-white/30">
                                    {ctaForPackage(pkg)} — pay securely via Paystack
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* What's included — every service bundled into this
                    package, each linking to its own service-detail page. */}
                {pkg.services.length > 0 && (
                    <section className="bg-white">
                        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
                            <div className="max-w-3xl">
                                <div className="mb-5 flex items-center gap-2">
                                    <span className="h-px w-8 bg-[#34325d]/50" />
                                    <span className="text-xs font-semibold uppercase tracking-widest text-[#34325d]">What's included</span>
                                </div>
                                <h2 className="font-serif text-2xl sm:text-3xl text-[#0A1F1C] font-bold sm:font-semibold">
                                    {pkg.services.length} service{pkg.services.length === 1 ? "" : "s"} in this package
                                </h2>
                            </div>
                            <div className="mt-8 grid gap-4 sm:grid-cols-2">
                                {pkg.services.map((service) => (
                                    <IncludedServiceRow key={service.id} service={service} />
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                {/* Benefits grid — from page_extras.benefits, same pattern
                    as service-detail.tsx. Only renders when set. */}
                {benefits.length > 0 && (
                    <section className="bg-gray-50">
                        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
                            <div className="max-w-3xl">
                                <div className="mb-5 flex items-center gap-2">
                                    <span className="h-px w-8 bg-[#34325d]/50" />
                                    <span className="text-xs font-semibold uppercase tracking-widest text-[#34325d]">{L.whyEyebrow}</span>
                                </div>
                                <h2 className="font-serif text-2xl sm:text-3xl text-[#0A1F1C] font-bold sm:font-semibold">
                                    {L.whyHeading}
                                </h2>
                            </div>
                            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {benefits.map((benefit, i) => (
                                    <div key={i} className="rounded-3xl border border-[#0A1F1C]/6 bg-white p-5 shadow-xs sm:p-6">
                                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#373461]/10">
                                            <Check size={18} className="text-[#373461]" />
                                        </span>
                                        <h3 className="mt-3.5 text-[15px] font-semibold leading-snug text-[#0A1F1C]">{benefit.title}</h3>
                                        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#0A1F1C]/60">{benefit.body}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                {/* 3-step process — generic across every package. */}
                <section className="bg-white">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
                        <div className="max-w-3xl">
                            <div className="mb-5 flex items-center gap-2">
                                <span className="h-px w-8 bg-[#34325d]/50" />
                                <span className="text-xs font-semibold uppercase tracking-widest text-[#34325d]">{L.stepsEyebrow}</span>
                            </div>
                            <h2 className="font-serif text-2xl sm:text-3xl text-[#0A1F1C] font-bold sm:font-semibold">
                                {L.stepsHeading}
                            </h2>
                        </div>
                        <div className="mt-8 grid gap-6 sm:grid-cols-3">
                            {steps.map((step, i) => {
                                const StepIcon = step.icon;
                                return (
                                    <div key={i} className="relative rounded-3xl border border-[#0A1F1C]/6 bg-white p-6 shadow-xs">
                                        <span className="absolute -top-3 -left-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#373461] text-[12px] font-bold text-white">
                                            {i + 1}
                                        </span>
                                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#373461]/10">
                                            <StepIcon size={20} className="text-[#373461]" />
                                        </span>
                                        <h3 className="mt-4 text-[15px] font-semibold leading-snug text-[#0A1F1C]">{step.title}</h3>
                                        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#0A1F1C]/60">{step.body}</p>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* FAQ accordion — from page_extras.faqs, only the first
                    item open by default, same as service-detail.tsx. */}
                {faqs.length > 0 && (
                    <section className="bg-gray-50">
                        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
                            <div className="max-w-3xl">
                                <div className="mb-5 flex items-center gap-2">
                                    <span className="h-px w-8 bg-[#34325d]/50" />
                                    <span className="text-xs font-semibold uppercase tracking-widest text-[#34325d]">FAQ</span>
                                </div>
                                <h2 className="font-serif text-2xl sm:text-3xl text-[#0A1F1C] font-bold sm:font-semibold">
                                    Common questions
                                </h2>
                                <div className="mt-8 rounded-3xl border border-[#0A1F1C]/6 bg-white px-5 shadow-xs sm:px-8">
                                    {faqs.map((faq, i) => (
                                        <PackageFaqItem
                                            key={i}
                                            faq={faq}
                                            index={i}
                                            isOpen={openFaqIndex === i}
                                            onToggle={() => setOpenFaqIndex(openFaqIndex === i ? null : i)}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    </section>
                )}

                {/* Related packages — other active packages of the same
                    registration type (PackageDetailController). */}
                {related.length > 0 && (
                    <section className="bg-white">
                        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
                            <div className="mb-8 flex items-center gap-2">
                                <span className="h-px w-8 bg-[#34325d]/50" />
                                <span className="text-xs font-semibold uppercase tracking-widest text-[#34325d]">{L.relatedEyebrow}</span>
                            </div>
                            <h2 className="font-serif text-2xl sm:text-3xl text-[#0A1F1C] font-bold sm:font-semibold">
                                {L.relatedHeading}
                            </h2>
                            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                                {related.map((item) => (
                                    <RelatedPackageCard key={item.id} pkg={item} />
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                <CTAFooter />
            </div>

            {bookCallOpen && <BookCallModal onClose={() => setBookCallOpen(false)} />}
        </>
    );
}