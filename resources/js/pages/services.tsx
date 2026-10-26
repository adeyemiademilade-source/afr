import { withDefaults } from "@/lib/section-content";
import { Head, Link, usePage } from '@inertiajs/react';
import React, { useState, useEffect, useRef } from "react";
import {
    Palette, MapPin, Users, Calculator, FileText, Landmark,
    Building2, Banknote, Shield, Database, Plane, Globe2,
    Megaphone, ScrollText, ArrowRight, Check, Menu, X, Phone,
    ChevronRight, Image, Globe, AtSign, Building, Archive,
    DoorOpen, Inbox, Briefcase, UserCheck, FileSignature,
    BookText, ShieldAlert, ClipboardList, BookCopy, NotebookPen,
    Wallet, Stamp, FileBadge, ReceiptText, Handshake,
    CreditCard, Copyright, Lock, Award, BadgeCheck, FileCheck2,
    FilePlus2, Ticket, Share2, BadgeDollarSign, SearchCheck,
    MailPlus, PenTool, Gavel, Radio, BookOpen,
} from "lucide-react";
import Header3 from '@/components/ui/header-3';
import CTAFooter from '@/components/ui/cta-footer';
import ScrollMeter from '@/components/ui/scroll-meter';
import BookCallModal from '@/components/ui/book-call-modal';
import { formatNaira, groupServicesByType, iconForCategory } from '@/lib/package-display';

/**
 * Formation — this page's category sections used to be hand-written
 * content (a hardcoded DEFAULT_CATEGORIES fallback, normally overridden
 * by a JSON blob edited in Admin > Website Pages > Services), separately
 * synced on top with a handful of fields pulled from the real catalog.
 * That meant a service could only be added, removed, reworded, or
 * re-priced here by editing it in *two* places — the catalog (Admin >
 * Services) for its own detail page, and the pages module for its card
 * here — and nothing stopped the two from drifting apart in between.
 *
 * buildCategoriesFromCatalog() below removes the second location
 * entirely: it groups the same live `services` prop the nav dropdown
 * (service-drop-down.jsx) and /services/{slug} already read — shared
 * globally via HandleInertiaRequests, sourced from
 * PackagesPageController::activeServices() — by service_type, the same
 * way groupServicesByType() already does for the dropdown. A category's
 * title/overview now come straight from Admin > Service Types (`name`
 * and `description`), and each service's icon/description/"what you
 * get" bullets/price/link come straight from Admin > Services (`icon`,
 * `description`/`detailed_description`, `page_extras.benefits`,
 * `price`, `slug`). Edit either admin screen and both this page and the
 * service's own detail page update together — there's no third copy of
 * the content left to fall out of sync.
 *
 * Only the page-level chrome around these sections (the hero copy and
 * the sidebar "book a call" prompt) still comes from the pages module —
 * that's genuine page copy, not per-service data, so it isn't part of
 * the drift problem this replaces.
 */

// `services.icon` is a plain lucide-react name string (Admin > Services
// lets an admin set it directly), since JSON/the database can't hold a
// component reference — this maps that string back to the actual icon
// component. A service with no icon set (most of the catalogue, today)
// falls back to a generic FileText icon rather than erroring.
const ICON_MAP = {
    Palette, MapPin, Users, Calculator, FileText, Landmark,
    Building2, Banknote, Shield, Database, Plane, Globe2,
    Megaphone, ScrollText, ArrowRight, Check, Menu, X, Phone,
    ChevronRight, Image, Globe, AtSign, Building, Archive,
    DoorOpen, Inbox, Briefcase, UserCheck, FileSignature,
    BookText, ShieldAlert, ClipboardList, BookCopy, NotebookPen,
    Wallet, Stamp, FileBadge, ReceiptText, Handshake,
    CreditCard, Copyright, Lock, Award, BadgeCheck, FileCheck2,
    FilePlus2, Ticket, Share2, BadgeDollarSign, SearchCheck,
    MailPlus, PenTool, Gavel, Radio, BookOpen,
};

// Every category section on this page renders in the same brand navy —
// packages/services never carried a per-category colour of their own in
// the database, it was always just this one constant repeated on every
// hardcoded category, so hardcoding it once here changes nothing visually.
const BRAND_COLOR = "#34325d";

/**
 * Groups the live services catalog into this page's category sections.
 * See the file-level comment above for why this replaced the old
 * hand-written-content + catalog-sync approach.
 */
function buildCategoriesFromCatalog(catalogServices) {
    return groupServicesByType(catalogServices || []).map((group) => ({
        id: group.id,
        title: group.title,
        icon: iconForCategory(group.id),
        color: BRAND_COLOR,
        bg: "light",
        overview: group.description || "",
        services: group.items.map((svc) => {
            const benefits = svc.page_extras?.benefits;
            return {
                icon: ICON_MAP[svc.icon] || FileText,
                title: svc.name,
                description: svc.description || svc.detailed_description || "",
                includes: benefits?.length ? benefits.map((b) => b.title) : undefined,
                slug: svc.slug,
                price: svc.price ?? null,
            };
        }),
    }));
}

/* ══════════════════════════════════════════════════════════════
   SCROLL REVEAL HOOK
══════════════════════════════════════════════════════════════ */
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

/* ══════════════════════════════════════════════════════════════
   COMPONENTS
══════════════════════════════════════════════════════════════ */

/**
 * Price badge for one service card — same presentation and same
 * price === null => "Quote" convention as the header's services
 * dropdown (service-drop-down.jsx's ServicePriceTag), since both read
 * price off the same live catalog record (Service.price, via
 * buildCategoriesFromCatalog above).
 */
function ServicePriceTag({ price, color }) {
    if (price === null || price === undefined) {
        return <span className="shrink-0 text-[11px] font-medium text-[#0A1F1C]/35">Quote</span>;
    }
    return (
        <span
            className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold"
            style={{ background: color + "12", color }}
        >
            {formatNaira(price)}
        </span>
    );
}

function ServiceCard({ service, color, index }) {
    const Icon = service.icon;
    return (
        <div 
            style={{ transitionDelay: `${(index % 3) * 75}ms` }}
            className="reveal-on-scroll group rounded-2xl border border-[#0A1F1C]/8 bg-white p-5 sm:p-7 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:shadow-[#0A1F1C]/8"
        >
            <div className="flex flex-col sm:flex-row items-start gap-4">
                <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors duration-200"
                    style={{ background: color + "12" }}
                >
                    <Icon size={20} style={{ color }} />
                </span>
                <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                        <h4 className="font-serif text-base sm:text-lg font-semibold text-[#0A1F1C] leading-snug">{service.title}</h4>
                        <ServicePriceTag price={service.price} color={color} />
                    </div>
                    <p className="mt-2 text-xs sm:text-[14px] leading-relaxed text-[#0A1F1C]/65">{service.description}</p>
                    {service.includes && (
                        <ul className="mt-4 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {service.includes.map((inc) => (
                                <li key={inc} className="flex items-center gap-2 text-[12px] text-[#0A1F1C]/55">
                                    <Check size={12} strokeWidth={2.5} style={{ color, flexShrink: 0 }} />
                                    <span>{inc}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                    <div className="mt-5 flex flex-wrap items-center gap-4">
                        {/* Every catalog service has a slug (services.slug is
                            required/unique in the database), so this always
                            links straight to the service's own detail page —
                            no separate order-modal fallback needed here. */}
                        <Link
                            href={"/services/" + service.slug}
                            className="inline-flex items-center gap-1.5 text-[13px] font-semibold transition-colors cursor-pointer"
                            style={{ color }}
                        >
                            Get started <ArrowRight size={13} />
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}

function CategorySection({ cat, index, total }) {
    const Icon = cat.icon;
    const isDark = cat.bg === "dark";
    const sectionRef = useRef(null);

    return (
        <section
            id={cat.id}
            ref={sectionRef}
            className="bg-white scroll-mt-24 sm:scroll-mt-12"
        >
            <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12 sm:py-16 lg:px-8 lg:py-20">
                {/* Category header */}
                <div className="reveal-on-scroll mb-8 sm:mb-10">
                    <div className="mb-4 flex items-center gap-3">
                        <span
                            className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-2xl"
                            style={{ background: cat.color + "20" }}
                        >
                            <Icon size={22} style={{ color: cat.color }} />
                        </span>
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: cat.color + "99" }}>
                                {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
                            </p>
                            <h2
                                className="font-serif text-2xl leading-tight sm:text-3xl font-bold sm:font-semibold"
                                style={{ color: isDark ? "#ffffff" : "#0A1F1C" }}
                            >
                                {cat.title}
                            </h2>
                        </div>
                    </div>
                    <div className="ml-0 max-w-2xl border-l-4 pl-4" style={{ borderColor: cat.color }}>
                        <p
                            className="text-xs sm:text-[15px] leading-relaxed"
                            style={{ color: isDark ? "rgba(255,255,255,0.60)" : "rgba(10,31,28,0.65)" }}
                        >
                            {cat.overview}
                        </p>
                    </div>
                </div>

                {/* Service cards */}
                <div className="space-y-4">
                    {cat.services.map((service, sIdx) => (
                        <ServiceCard key={service.title} service={service} color={cat.color} isDark={isDark} index={sIdx} />
                    ))}
                </div>
            </div>

            {/* Divider */}
            <div
                className="h-px"
                style={{
                    background: isDark
                        ? "linear-gradient(to right, transparent, rgba(255,255,255,0.08), transparent)"
                        : "linear-gradient(to right, transparent, rgba(10,31,28,0.08), transparent)",
                }}
            />
        </section>
    );
}

/* ══════════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════════ */
/* ══════════════════════════════════════════════════════════════
   PAGE HERO + SIDEBAR CTA — page-level chrome, not per-service
   data, so this still comes from the pages module (Admin > Website
   Pages > Services) rather than the catalog. This fallback content
   is used only if that page hasn't been seeded/edited yet.
══════════════════════════════════════════════════════════════ */
const DEFAULT_HERO = {
    eyebrow: "All services",
    title: "Everything your business needs to launch, operate, and grow.",
    // {count} is replaced with the live category count at render time,
    // so this never drifts out of sync if a category is added/removed —
    // see FullServicesPage() below.
    intro: "DAS Formation provides {count} categories of corporate service — from CAC registration and virtual addresses to digital marketing and data protection compliance. Every service is handled by qualified professionals, with transparent pricing and no hidden charges.",
};

const DEFAULT_SIDEBAR_CTA = {
    title: "Not sure where to start?",
    text: "Speak with an advisor — free, no commitment.",
    cta_text: "Book a call",
    cta_href: "/contacts",
};

export default function FullServicesPage() {
    const { sections, services: catalogServices } = usePage().props as any;
    const [bookCallOpen, setBookCallOpen] = useState(false);

    // See buildCategoriesFromCatalog()'s docblock near the top of this
    // file — this is now the *only* place category/service content for
    // this page comes from, so editing a service in Admin > Services or
    // a category in Admin > Service Types is all it takes to update it.
    const CATEGORIES = React.useMemo(
        () => buildCategoriesFromCatalog(catalogServices),
        [catalogServices]
    );

    const HERO = sections?.hero?.title ? { ...DEFAULT_HERO, ...sections.hero } : DEFAULT_HERO;
  const LABELS = withDefaults({ directoryLabel: "Services directory" }, sections?.labels);
    const heroIntro = (HERO.intro || '').replace('{count}', String(CATEGORIES.length));
    const SIDEBAR_CTA = sections?.sidebar_cta?.title
        ? { ...DEFAULT_SIDEBAR_CTA, ...sections.sidebar_cta }
        : DEFAULT_SIDEBAR_CTA;

    const [activeId, setActiveId] = useState(() => CATEGORIES[0]?.id ?? null);
    const scrollRef = useScrollReveal();

    // Observe which section is in view
    useEffect(() => {
        const observers = [];
        CATEGORIES.forEach((cat) => {
            const el = document.getElementById(cat.id);
            if (!el) return;
            const obs = new IntersectionObserver(
                ([entry]) => { if (entry.isIntersecting) setActiveId(cat.id); },
                { threshold: 0.15 }
            );
            obs.observe(el);
            observers.push(obs);
        });
        return () => observers.forEach((o) => o.disconnect());
    }, []);

    function scrollTo(id) {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    return (
        <>
            <Head title="Services - DAS Formation">
                <link rel="preconnect" href="https://fonts.bunny.net" />
                <link
                    href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600"
                    rel="stylesheet"
                />
            </Head>

            {/* Scroll Reveal & Custom Styling */}
            <div ref={scrollRef} className="font-sans antialiased bg-white min-h-screen overflow-x-hidden">
                <ScrollMeter containerRef={null} />
                <Header3 />

                {/* ── Two-panel layout ── */}
                <div className="flex min-h-screen bg-white">

                    {/* ── LEFT: sticky sidebar (desktop only) ── */}
                    <aside className="sticky top-28 left-4 hidden h-[calc(100vh-8rem)] w-64 shrink-0 overflow-y-auto bg-gray-100 rounded-2xl lg:block xl:w-72 my-6 ml-6">
                        <div className="px-5 py-6">
                            <p className="mb-4 text-[10px] font-bold uppercase tracking-widest text-[#0A1F1C]/35">
                                {LABELS.directoryLabel}
                            </p>
                            <nav className="space-y-0.5">
                                {CATEGORIES.map((cat) => {
                                    const Icon = cat.icon;
                                    const isActive = activeId === cat.id;
                                    return (
                                        <button
                                            key={cat.id}
                                            onClick={() => scrollTo(cat.id)}
                                            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all cursor-pointer"
                                            style={{
                                                background: isActive ? cat.color + "12" : "transparent",
                                            }}
                                        >
                                            <span
                                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                                                style={{ background: isActive ? cat.color + "20" : cat.color + "0f" }}
                                            >
                                                <Icon size={14} style={{ color: cat.color }} />
                                            </span>
                                            <span
                                                className="text-[13px] font-semibold leading-snug"
                                                style={{ color: isActive ? cat.color : "rgba(10,31,28,0.60)" }}
                                            >
                                                {cat.title}
                                            </span>
                                            {isActive && (
                                                <ChevronRight size={13} className="ml-auto shrink-0" style={{ color: cat.color }} />
                                            )}
                                        </button>
                                    );
                                })}
                            </nav>

                            {/* Sidebar CTA */}
                            <div className="mt-8 rounded-2xl border border-[#373461]/20 bg-[#373461]/5 p-4">
                                <p className="text-[13px] font-semibold text-[#0A1F1C]">{SIDEBAR_CTA.title}</p>
                                <p className="mt-1 text-[12px] text-[#0A1F1C]/55">{SIDEBAR_CTA.text}</p>
                                <button
                                    type="button"
                                    onClick={() => setBookCallOpen(true)}
                                    className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-[#373461] hover:text-[#09573F]"
                                >
                                    {SIDEBAR_CTA.cta_text || 'Book a call'} <ArrowRight size={12} />
                                </button>
                            </div>
                        </div>
                    </aside>

                    {/* ── RIGHT: content ── */}
                    <div className="min-w-0 flex-1 bg-white">

                        {/* Page hero */}
                        <div className="px-4 sm:px-6 py-12 sm:py-16 lg:px-10 lg:py-20">
                            <div className="mx-auto max-w-4xl">
                                <div className="reveal-on-scroll flex items-center gap-2 mb-4">
                                    <span className="h-px w-8 bg-[#34325d]/60" />
                                    <span className="text-xs font-semibold uppercase tracking-widest text-[#34325d]">{HERO.eyebrow}</span>
                                </div>
                                <h1 className="reveal-on-scroll font-serif text-[1.75rem] sm:text-5xl lg:text-[3.5rem] leading-[1.15] tracking-tight text-gray-800 font-bold sm:font-semibold">
                                    {HERO.title}
                                </h1>
                                <p className="reveal-on-scroll mt-4 sm:mt-5 max-w-2xl text-sm sm:text-[17px] leading-relaxed text-gray-600">
                                    {heroIntro}
                                </p>
                                <div className="reveal-on-scroll mt-6 sm:mt-8 flex flex-wrap gap-2 sm:gap-3">
                                    {CATEGORIES.slice(0, 6).map((cat) => {
                                        const Icon = cat.icon;
                                        return (
                                            <button
                                                key={cat.id}
                                                onClick={() => scrollTo(cat.id)}
                                                className="flex items-center gap-2 rounded-full border border-gray-700 bg-gray-800 px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-[13px] font-medium text-white/90 transition-all hover:bg-gray-700 cursor-pointer"
                                            >
                                                <Icon size={13} style={{ color: "#FFFFFF" }} />
                                                {cat.title}
                                            </button>
                                        );
                                    })}
                                    {CATEGORIES.length > 6 && (
                                        <button
                                            onClick={() => scrollTo(CATEGORIES[6].id)}
                                            className="flex items-center gap-1 rounded-full border border-gray-300 bg-gray-100 px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-[13px] text-gray-700 hover:bg-gray-200 transition-colors cursor-pointer"
                                        >
                                            +{CATEGORIES.length - 6} more
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Mobile horizontal nav */}
                        <div className="sticky top-[64px] z-30 border-y border-[#0A1F1C]/8 bg-white/95 backdrop-blur-md lg:hidden">
                            <div className="flex gap-2 overflow-x-auto px-4 py-3 no-scrollbar">
                                {CATEGORIES.map((cat) => {
                                    const Icon = cat.icon;
                                    const isActive = activeId === cat.id;
                                    return (
                                        <button
                                            key={cat.id}
                                            onClick={() => scrollTo(cat.id)}
                                            className="flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer"
                                            style={{
                                                background: isActive ? cat.color : "#F3F4F6",
                                                color: isActive ? "white" : "rgba(10,31,28,0.65)",
                                            }}
                                        >
                                            <Icon size={13} />
                                            {cat.title}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* All category sections */}
                        {CATEGORIES.map((cat, i) => (
                            <CategorySection key={cat.id} cat={cat} index={i} total={CATEGORIES.length} />
                        ))}
                        
                    </div>
                </div>
            </div>

            <CTAFooter />

            {bookCallOpen && <BookCallModal onClose={() => setBookCallOpen(false)} />}
        </>
    );
}