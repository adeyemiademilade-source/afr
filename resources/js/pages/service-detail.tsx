import { Head, usePage } from "@inertiajs/react";
import { withDefaults } from "@/lib/section-content";
import { useCheckoutCopy, DEFAULT_CART_BUTTONS } from "@/lib/use-checkout-copy";
import React, { useEffect, useState } from "react";
import {
    ArrowRight,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    Clock,
    CreditCard,
    MousePointerClick,
    Rocket,
    ShieldCheck,
} from "lucide-react";
import Header3 from "@/components/ui/header-3";
import CTAFooter from "@/components/ui/cta-footer";
import ScrollMeter from "@/components/ui/scroll-meter";
import BookCallModal from "@/components/ui/book-call-modal";
import QuoteRequestModal from "@/components/ui/quote-request-modal";
import DomainSearchField, { DomainSearchResult } from "@/components/client/domain-search-field";
import { CatalogItem } from "@/components/order-wizard";
import { formatNaira, iconForFeature } from "@/lib/package-display";
import { addServiceToCart, addToCart, getCartServiceDomain, isInCart, onCartChange } from "@/lib/cart";
import CartSearchGate, { CartCheck, CartChecks, checksSatisfy, requiresSearch, serviceSearchRequirements } from "@/components/client/cart-search-gate";

/**
 * Formation — Service detail page
 * ("Add to cart" + related services), modeled on
 * yourcompanyformations.co.uk's per-service page layout — see
 * service-detail-pages-handover.md for the design note this
 * implements. Both `service` and every entry in `related` are the same
 * live `Service` rows the "Services" nav dropdown and /services already
 * read (ServiceDetailController — no separate copy of price/
 * description).
 *
 * Single scrollable column, same shape as every other marketing page
 * (packages.tsx, services.tsx's own hero) — no persistent sidebar.
 * "Add to cart" adds to the real cart (resources/js/lib/cart.js);
 * checkout happens from /cart (cart.tsx), which turns the cart into one
 * order + one payment (CartController::checkout()).
 */

interface ServiceTypeInfo {
    id: number;
    name: string;
    slug?: string;
}

interface ServiceBenefit {
    title: string;
    body: string;
}

interface ServiceFaq {
    q: string;
    a: string;
}

interface ServiceItem extends CatalogItem {
    slug: string;
    reference?: string;
    service_type?: ServiceTypeInfo | string | null;
    detailed_description?: string | null;
    page_extras?: { timeline?: string; benefits?: ServiceBenefit[]; faqs?: ServiceFaq[] } | null;
    // Resolved server-side on every serialized Service (Service::$appends) —
    // drive the name/domain check collected before the service enters the cart.
    needs_domain_search?: boolean;
    name_search_entity_type?: string | null;
}

/**
 * The standalone "domain only" service (no hosting) — same slug as
 * Service::DOMAIN_ONLY_SLUG on the server. It has no catalog price
 * (depends on the extension), so its page runs a domain check instead
 * and the cart carries the checked domain to checkout, which prices and
 * saves it (CartController::checkout()) — no re-check after payment.
 * Accepts ?domain=&domain_search_id=&price= from the welcome-page search.
 */
const DOMAIN_ONLY_SLUG = "domain-name-registration";

interface CarriedDomain {
    name: string;
    search_id: number | null;
    price: number | null;
}

function categoryLabel(service: ServiceItem) {
    if (!service.service_type) return null;
    return typeof service.service_type === "string" ? service.service_type : service.service_type.name;
}

/**
 * Generic across every service (Select → Checkout → Start using) — see
 * the handover note's schema decision on why this is hardcoded here
 * rather than driven by per-service data, unlike the benefits/FAQ
 * sections below.
 */
const DEFAULT_LABELS = {
    qualityBadge: "Handled by qualified professionals",
    intakeBadge: "Clear, guided intake process",
    pricingLabel: "Pricing",
    quotePriceLabel: "Get a quote",
    whyEyebrow: "Why this service",
    whyHeading: "What you get",
    stepsEyebrow: "How it works",
    stepsHeading: "Three simple steps",
    relatedEyebrow: "You may also need",
    relatedHeading: "Related & addon services",
};

const PROCESS_STEPS = [
    {
        icon: MousePointerClick,
        title: "Select your service",
        body: "Choose this service (or add it alongside others) and tell us anything specific to your business it needs to account for.",
    },
    {
        icon: CreditCard,
        title: "Checkout securely",
        body: "Pay online via Paystack, or request a quote first if this service is priced per job. You'll get confirmation and next steps immediately.",
    },
    {
        icon: Rocket,
        title: "We start the work",
        body: "Your assigned advisor picks it up, keeps you updated at each stage, and hands over the completed deliverable — certificate, document, or access, depending on the service.",
    },
];

/** FAQ accordion item — same expand/collapse pattern as faqs.tsx's AccordionItem, self-contained here with the indigo brand color instead of a per-category one. */
function ServiceFaqItem({ faq, index, isOpen, onToggle }: { faq: ServiceFaq; index: number; isOpen: boolean; onToggle: () => void }) {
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

/**
 * Shared "Add to cart" button — reflects live cart state so it can't get
 * out of sync if the same service is added from two places on the page.
 * `tone="gold"` is the hero price panel's own button treatment (matches
 * the approved preview's "Order now" button sitting on the dark hero
 * background); `tone="indigo"` (default) is used everywhere else,
 * e.g. RelatedServiceCard's white-background context, where gold
 * wouldn't read as clearly against a light background. Button text
 * stays "Add to cart"/"In cart"/"Request a quote" — the real cart flow,
 * not the preview's placeholder "Order now" copy — only the color
 * treatment follows the preview. "Request a quote" (null-priced
 * services) opens the same QuoteRequestModal /packages' "Services
 * marketplace" section already uses (QuoteRequestController), pre-
 * filled with just this one service, instead of sending the visitor
 * off to /contacts.
 */
function AddToCartButton({
    service,
    size = "default",
    tone = "indigo",
}: {
    service: ServiceItem;
    size?: "default" | "small";
    tone?: "indigo" | "gold";
}) {
    const CB = useCheckoutCopy("cart_buttons", DEFAULT_CART_BUTTONS);
    const [added, setAdded] = useState(false);

    useEffect(() => {
        setAdded(isInCart(service.id));
        return onCartChange(() => setAdded(isInCart(service.id)));
    }, [service.id]);

    const [quoteModalOpen, setQuoteModalOpen] = useState(false);

    // A service that needs a business-name and/or domain check can only enter
    // the cart together with it (the server refuses it otherwise) — collect it
    // first, so name and domain are settled before payment. See
    // components/client/cart-search-gate.tsx.
    const requirements = serviceSearchRequirements(service as any);
    const needsSearch = requiresSearch(requirements);
    const [gateOpen, setGateOpen] = useState(false);
    const [addError, setAddError] = useState<string | null>(null);

    // A name already proved available is handed over from the homepage search
    // modal as ?name=&name_search_id= (this page's own button only — not the
    // related-service buttons). It goes into the cart with the service, so
    // checkout and the client portal already have it.
    const { url: pageUrl } = usePage();
    const [carriedName] = useState<CartCheck | null>(() => {
        if (size === "small" || requirements.nameEntityType === null) return null;
        const params = new URL(pageUrl, "http://localhost").searchParams;
        const name = params.get("name")?.trim().replace(/\s+/g, " ");
        const id = Number(params.get("name_search_id"));
        return name && name.length >= 3 && Number.isInteger(id) && id > 0 ? { name, search_id: id, own: false } : null;
    });

    function startAdd() {
        const checks: CartChecks = carriedName ? { name: carriedName } : {};
        if (!needsSearch || checksSatisfy(requirements, checks)) handleAdd(checks);
        else setGateOpen(true);
    }

    function handleAdd(checks: CartChecks = {}) {
        setAddError(null);
        setGateOpen(false);
        addServiceToCart(service.id, checks, (message: string) => setAddError(message));
    }

    if ((service.price === null || service.price === undefined) && service.slug !== DOMAIN_ONLY_SLUG) {
        return (
            <>
                <button
                    type="button"
                    onClick={() => setQuoteModalOpen(true)}
                    className={
                        size === "small"
                            ? "inline-flex items-center justify-center gap-1.5 rounded-full bg-[#373461]/8 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#373461] transition-colors hover:bg-[#373461] hover:text-white"
                            : `flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-[15px] font-semibold shadow-sm transition-colors active:scale-95 ${tone === "gold" ? "bg-[#C9A227] text-[#18172b] hover:bg-[#dab647]" : "bg-[#373461] text-white hover:bg-[#423d9c]"}`
                    }
                >
                    <span>{CB.requestQuoteLabel}</span>{size !== "small" && <ArrowRight size={15} />}
                </button>
                {quoteModalOpen && (
                    <QuoteRequestModal
                        services={[{ id: service.id, name: service.name, price: service.price ?? null, intake_questions: service.intake_questions }]}
                        onClose={() => setQuoteModalOpen(false)}
                    />
                )}
            </>
        );
    }

    // Once added, surface "View cart" right away (same as package-detail
    // and DomainOnlyPanel) instead of leaving a dead, disabled "In cart"
    // button — the visitor's next step is almost always the cart.
    if (added) {
        if (size === "small") {
            return (
                <a
                    href="/cart"
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#373461] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#423d9c]"
                >
                    <CheckCircle2 size={14} /> {CB.viewCartLabel}
                </a>
            );
        }
        return (
            <div className="space-y-2">
                <div
                    className={`flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-[15px] font-semibold ${tone === "gold" ? "border border-white/10 bg-white/10 text-white/60" : "bg-[#0A1F1C]/8 text-[#0A1F1C]/50"}`}
                >
                    <CheckCircle2 size={15} /> {CB.inCartLabel}
                </div>
                <a
                    href="/cart"
                    className={`flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-[15px] font-semibold shadow-sm transition-colors ${tone === "gold" ? "bg-[#C9A227] text-[#18172b] hover:bg-[#dab647]" : "bg-[#373461] text-white hover:bg-[#423d9c]"}`}
                >
                    {CB.viewCartLabel} <ArrowRight size={15} />
                </a>
            </div>
        );
    }

    return (
        <>
            {carriedName && (
                <div className={`mb-2.5 flex min-w-0 items-center gap-1.5 rounded-xl px-3.5 py-2 ${tone === "gold" ? "border border-white/10 bg-white/5" : "bg-[#0A1F1C]/5"}`}>
                    <CheckCircle2 size={14} className="shrink-0 text-emerald-500" />
                    <div className="min-w-0">
                        <p className={`text-[10.5px] font-medium leading-none ${tone === "gold" ? "text-white/50" : "text-[#0A1F1C]/50"}`}>{CB.companyNameLabel}</p>
                        <p className={`mt-1 truncate text-[13.5px] font-semibold leading-tight ${tone === "gold" ? "text-white" : "text-[#0A1F1C]"}`} title={carriedName.name}>{carriedName.name}</p>
                    </div>
                </div>
            )}
            <button
                type="button"
                onClick={startAdd}
                className={
                    size === "small"
                        ? "inline-flex items-center justify-center gap-1.5 rounded-full bg-[#373461]/8 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#373461] transition-colors hover:bg-[#373461] hover:text-white"
                        : `flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-[15px] font-semibold shadow-sm transition-colors active:scale-95 ${tone === "gold" ? "bg-[#C9A227] text-[#18172b] hover:bg-[#dab647]" : "bg-[#373461] text-white hover:bg-[#423d9c]"}`
                }
            >
                <span>{CB.addToCartLabel}</span>{size !== "small" && <ArrowRight size={15} />}
            </button>
            {addError && (
                <p role="alert" className="mt-2 text-[12.5px] font-medium text-[#B3401F]">
                    {addError}
                </p>
            )}
            {gateOpen && (
                <CartSearchGate
                    title={service.name}
                    requirements={requirements}
                    initial={carriedName ? { name: carriedName } : undefined}
                    onConfirm={handleAdd}
                    onClose={() => setGateOpen(false)}
                />
            )}
        </>
    );
}

/** Price panel + domain check + cart button for the domain-only service. */
function DomainOnlyPanel({ service, onTalk }: { service: ServiceItem; onTalk: () => void }) {
    const CB = useCheckoutCopy("cart_buttons", DEFAULT_CART_BUTTONS);
    const { url } = usePage();

    const [domain, setDomain] = useState<CarriedDomain | null>(() => {
        const params = new URL(url, "http://localhost").searchParams;
        const name = params.get("domain")?.trim().toLowerCase();
        if (name) {
            const id = Number(params.get("domain_search_id"));
            const price = params.get("price");
            return {
                name,
                search_id: Number.isInteger(id) && id > 0 ? id : null,
                price: price !== null && price !== "" && !Number.isNaN(Number(price)) ? Number(price) : null,
            };
        }
        return getCartServiceDomain(service.id);
    });
    const [changing, setChanging] = useState(false);
    const [inCart, setInCart] = useState(false);
    const [cartDomainName, setCartDomainName] = useState<string | null>(null);

    useEffect(() => {
        function sync() {
            setInCart(isInCart(service.id));
            setCartDomainName(getCartServiceDomain(service.id)?.name ?? null);
        }
        sync();
        return onCartChange(sync);
    }, [service.id]);

    function onChecked(result: DomainSearchResult | null) {
        if (result?.available) {
            setDomain({
                name: result.domain,
                search_id: result.id,
                price: result.price !== null && result.price !== undefined ? Number(result.price) : null,
            });
            setChanging(false);
        }
    }

    const showSearch = !domain || changing;

    return (
        <>
            <p className="text-[12px] font-semibold uppercase tracking-wide text-white/40">
                {domain && !changing ? `${CB.domainPricePrefix} ${domain.name}` : CB.domainPricingLabel}
            </p>
            <p className="mt-1 text-2xl font-semibold text-white sm:text-3xl">
                {domain && !changing && domain.price !== null ? formatNaira(domain.price) : CB.domainCheckPrompt}
            </p>
            <p className="mt-0.5 text-[12.5px] text-white/40">
                {domain && !changing ? CB.domainOnlyNote : CB.domainPriceNote}
            </p>

            <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-white/40">{CB.yourDomainLabel}</p>
                {!showSearch && domain ? (
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5 break-all text-[14px] font-semibold text-white">
                            <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
                            {domain.name}
                        </span>
                        <button type="button" onClick={() => setChanging(true)} className="text-[12px] font-semibold text-[#D4A954] hover:underline">
                            {CB.changeLabel}
                        </button>
                        <p className="w-full text-[11.5px] text-white/45">
                            {domain.search_id
                                ? CB.domainCheckedNote
                                : CB.domainConfirmLaterNote}
                        </p>
                    </div>
                ) : (
                    <div className="mt-2">
                        <DomainSearchField resetKey={`svc-${service.id}`} onChange={onChecked} theme="dark" />
                        {domain && (
                            <button type="button" onClick={() => setChanging(false)} className="mt-2 text-[12px] font-semibold text-white/60 hover:underline">
                                {CB.keepLabel} {domain.name}
                            </button>
                        )}
                    </div>
                )}
            </div>

            <div className="mt-5">
                {inCart ? (
                    <div className="space-y-2">
                        <div className="flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/10 px-6 py-3 text-[15px] font-semibold text-white/60">
                            <CheckCircle2 size={15} /> {CB.inYourCartLabel}{cartDomainName ? ` · ${cartDomainName}` : ""}
                        </div>
                        {domain && !showSearch && domain.name !== cartDomainName && (
                            <button
                                type="button"
                                onClick={() => addToCart(service.id, domain)}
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
                        disabled={!domain || changing}
                        onClick={() => domain && addToCart(service.id, domain)}
                        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#C9A227] px-6 py-3 text-[15px] font-semibold text-[#18172b] shadow-sm transition-colors hover:bg-[#dab647] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {domain && !changing ? (
                            <>
                                {CB.addToCartLabel} <ArrowRight size={15} />
                            </>
                        ) : (
                            CB.checkDomainToContinueLabel
                        )}
                    </button>
                )}
            </div>
            <button
                type="button"
                onClick={onTalk}
                className="mt-2.5 w-full rounded-full border border-white/15 px-6 py-2.5 text-[13.5px] font-semibold text-white/80 transition-colors hover:bg-white/5"
            >
                {CB.talkToAdvisorLabel}
            </button>
        </>
    );
}

function RelatedServiceCard({ service }: { service: ServiceItem }) {
    const Icon = iconForFeature(service.name);
    return (
        <div className="flex flex-col rounded-3xl border border-[#0A1F1C]/8 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-[#0A1F1C]/14 hover:shadow-lg hover:shadow-[#0A1F1C]/5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#373461]/10">
                <Icon size={18} className="text-[#373461]" />
            </span>
            <a href={"/services/" + service.slug} className="mt-3 block">
                <h3 className="text-[15px] font-semibold leading-snug text-[#0A1F1C] hover:text-[#373461]">{service.name}</h3>
            </a>
            {service.description && (
                <p className="mt-1.5 line-clamp-3 text-[13px] leading-relaxed text-[#0A1F1C]/55">{service.description}</p>
            )}
            <div className="mt-4 flex items-center justify-between gap-2">
                {service.price === null || service.price === undefined ? (
                    <span className="text-[13px] font-semibold text-[#0A1F1C]/45">Quote</span>
                ) : (
                    <span className="text-[15px] font-bold text-[#373461]">{formatNaira(service.price)}</span>
                )}
                <AddToCartButton service={service} size="small" />
            </div>
        </div>
    );
}

export default function ServiceDetailPage() {
    const { service, related, sections } = usePage().props as unknown as {
        service: ServiceItem;
        related: ServiceItem[];
        sections?: Record<string, any>;
    };
    const L = withDefaults(DEFAULT_LABELS, sections?.labels);
    const CB2 = useCheckoutCopy("cart_buttons", DEFAULT_CART_BUTTONS);
    const steps = PROCESS_STEPS.map((d, i) => withDefaults(d as Record<string, any>, sections?.steps?.items?.[i]) as typeof d);

    const [bookCallOpen, setBookCallOpen] = useState(false);
    const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

    const category = categoryLabel(service);
    const benefits = service.page_extras?.benefits ?? [];
    const faqs = service.page_extras?.faqs ?? [];
    // Top 3 benefit titles, reused as quick checkmark highlights in the
    // hero — same "✓ short phrase" list as the approved preview, without
    // a separate highlights field: services with no page_extras.benefits
    // yet fall back to the original trust-badge row below instead.
    const heroHighlights = benefits.slice(0, 3).map((b) => b.title);

    return (
        <>
            <Head title={`${service.name} - DAS Formation`} />

            {/* Single scrollable column — same page shape as every other
                marketing page (packages.tsx, /services' own hero); no
                persistent sidebar. */}
            <div className="font-sans antialiased bg-white min-h-screen overflow-x-hidden">
                <ScrollMeter containerRef={null} />
                <Header3 />

                {/* Hero — two-column layout matching the approved preview
                    (Registered_Business_Address___DAS_Formation__preview_.html):
                    copy + checkmark highlights on the left, the price/CTA
                    panel embedded directly in the dark hero on the right,
                    rather than as a separate white section below it. Same
                    dark gradient band as /contacts and /cart. Container
                    matches header/footer's own max-w-7xl so section edges
                    line up; collapses to a single stacked column below lg,
                    same as the preview's bare grid (no explicit sm-only
                    breakpoint needed). */}
                <section className="relative overflow-hidden bg-gradient-to-r from-[#18172b] to-[#0b0924]">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
                        <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-white/45">
                            <a href="/" className="hover:text-white/70">Home</a>
                            <ChevronRight size={12} />
                            <a href="/services" className="hover:text-white/70">Services</a>
                            {category && (
                                <>
                                    <ChevronRight size={12} />
                                    <span>{category}</span>
                                </>
                            )}
                            <ChevronRight size={12} />
                            <span className="text-white/70 font-medium">{service.name}</span>
                        </div>

                        <div className="mt-6 grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:items-start">
                            {/* Left: name, description, quick highlights */}
                            <div>
                                {category && (
                                    <span className="rounded-full border border-white/20 px-3 py-1 text-[12px] font-semibold uppercase tracking-wide text-white/80">
                                        {category}
                                    </span>
                                )}

                                <h1 className="mt-4 font-serif text-[1.75rem] sm:text-4xl lg:text-[2.75rem] leading-tight text-white font-bold sm:font-semibold">
                                    {service.name}
                                </h1>

                                {service.description && (
                                    <p className="mt-4 text-[15px] sm:text-base leading-relaxed text-white/60 whitespace-pre-line">
                                        {service.description}
                                    </p>
                                )}

                                {/* Checkmark highlights, reusing the first 3
                                    page_extras.benefit titles (no separate
                                    "highlights" field). Services without
                                    page_extras yet — most of the catalogue,
                                    for now — fall back to the original
                                    trust-badge row so the hero still reads
                                    as complete. */}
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
                                        <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-white/70" /> {L.qualityBadge}</span>
                                        <span className="flex items-center gap-1.5"><Clock size={14} className="text-white/70" /> {L.intakeBadge}</span>
                                    </div>
                                )}
                            </div>

                            {/* Right: price panel, embedded in the hero
                                itself (glass card on the dark gradient)
                                rather than a separate white section below
                                it. */}
                            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 sm:p-7">
                                {service.slug === DOMAIN_ONLY_SLUG ? (
                                    <DomainOnlyPanel service={service} onTalk={() => setBookCallOpen(true)} />
                                ) : (
                                    <>
                                    {service.price === null || service.price === undefined ? (
                                        <>
                                            <p className="text-[12px] font-semibold uppercase tracking-wide text-white/40">{L.pricingLabel}</p>
                                            <p className="mt-1 text-2xl font-semibold text-white sm:text-3xl">{L.quotePriceLabel}</p>
                                        </>
                                    ) : (
                                        <>
                                            <p className="text-[12px] font-semibold uppercase tracking-wide text-white/40">Price</p>
                                            <p className="mt-1 text-2xl font-semibold text-white sm:text-3xl">{formatNaira(service.price)}</p>
                                        </>
                                    )}
                                    {service.page_extras?.timeline && (
                                        <p className="mt-2 text-[12.5px] text-white/50">
                                            {service.page_extras.timeline.toLowerCase() === 'monthly'
                                                ? 'Billed monthly'
                                                : `Typical delivery: ${service.page_extras.timeline}`}
                                        </p>
                                    )}
                                    <div className="mt-5">
                                        <AddToCartButton service={service} tone="gold" />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setBookCallOpen(true)}
                                        className="mt-2.5 w-full rounded-full border border-white/15 px-6 py-2.5 text-[13.5px] font-semibold text-white/80 transition-colors hover:bg-white/5"
                                    >
                                        {CB2.talkToAdvisorLabel}
                                    </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </section>

                {/* Detailed description — longer-form copy distinct from
                    the short blurb in the hero (services.description vs
                    services.detailed_description; see the migration that
                    added the latter). Only renders when set, so services
                    without it just skip straight to price → related, same
                    as today. Kept at the hero/price panel's own max-w-3xl
                    text width for the same reading-line-length reason. */}
                {service.detailed_description && (
                    <section className="bg-white">
                        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
                            <div className="max-w-3xl">
                                <div className="mb-5 flex items-center gap-2">
                                    <span className="h-px w-8 bg-[#34325d]/50" />
                                    <span className="text-xs font-semibold uppercase tracking-widest text-[#34325d]">About this service</span>
                                </div>
                                <div className="space-y-4 whitespace-pre-line text-[15px] leading-relaxed text-[#0A1F1C]/70">
                                    {service.detailed_description}
                                </div>
                            </div>
                        </div>
                    </section>
                )}

                {/* Benefits grid — per-service, from page_extras.benefits.
                    Alternates to bg-gray-50 against the white sections
                    above/below it (contacts.tsx's "Send us a message"
                    convention — not the bg-[#faf9f7] used in the earlier
                    preview). Only renders when the service has benefits
                    set. */}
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

                {/* 3-step process — generic across every service, hardcoded
                    (see PROCESS_STEPS above), not driven by page_extras.
                    Always renders regardless of whether this service has
                    benefits/FAQ content. */}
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

                {/* FAQ accordion — per-service, from page_extras.faqs.
                    Same bg-gray-50 alternation as the benefits grid. Only
                    the first item opens by default (openFaqIndex = 0);
                    only renders when the service has FAQs set. */}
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
                                        <ServiceFaqItem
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

                {/* Related / addon services */}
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
                            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                {related.map((item) => (
                                    <RelatedServiceCard key={item.id} service={item} />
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