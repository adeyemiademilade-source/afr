import { Head, router, usePage } from '@inertiajs/react';
import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Search, ChevronDown, Menu, X, ShieldCheck, BadgeCheck, Star,
  FileText, Building2, Users, Globe2, Palette, Monitor, BookOpen,
  ArrowRight, Phone, MapPin, LayoutGrid, BookMarked, HelpCircle,
  ShoppingCart, Twitter, Linkedin, Facebook, Instagram,
} from "lucide-react";
import Logo from '../../../assets/img/logo.jpg';
import LoanImg from '../../../assets/img/loan-bg.webp';
import SavingsImg from '../../../assets/img/savings-bg.webp';
import ServicesDropdownPanel from '@/components/ui/service-drop-down';
import OrderModal, { consumeOrderModalResume } from '@/components/ui/order-modal';
import BookCallModal from '@/components/ui/book-call-modal';
import CookieConsentBanner from '@/components/ui/cookie-consent-banner';
import GuestChatWidget from '@/components/guest-chat-widget';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { UserMenuContent } from '@/components/user-menu-content';
import { useInitials } from '@/hooks/use-initials';
import { formatNaira, billingCycleLabel } from '@/lib/package-display';
import { getCartCount, onCartChange } from '@/lib/cart';


/**
 * Formation — Hero Section
 * Nav upgraded with rich dropdown mega-menus per main nav item.
 *
 * Content (stripe, nav mega-menus, CTA labels) is site-wide and
 * admin-editable (see Admin > Website Pages > Site Header (Global)),
 * same pattern as cta-footer.jsx — this component renders identically
 * on every marketing page, so it reads from the `header` prop Inertia
 * shares on every request (see HandleInertiaRequests::share()) rather
 * than a page-specific `sections` prop. An explicit `content` prop is
 * still supported and takes priority, matching pricing-section.jsx's
 * packages/services convention.
 *
 * The "Services" nav item's label is freely renameable from that same
 * admin editor without losing its live services dropdown — see
 * isServicesNav() below for how that item is identified independently
 * of whatever it's currently labeled.
 */

// Dropdown-panel images are stored as a plain key string since JSON
// can't hold an import reference — this maps that string back to the
// actual imported image. "" (no image) is a valid, common value.
const NAV_IMAGE_MAP = { LoanImg, SavingsImg, "": "" };

// Icons are stored as plain strings since JSON can't hold a component
// reference — this maps that string back to the actual icon component.
const NAV_ICON_MAP = {
  ShieldCheck, Star, FileText, Building2, Users, Globe2, Palette,
  Monitor, BookOpen, Phone, MapPin, LayoutGrid, BookMarked, HelpCircle,
};

function resolveNavItem(item) {
  return {
    ...item,
    imgSrc: NAV_IMAGE_MAP[item.imgSrc] ?? item.imgSrc,
    groups: (item.groups || []).map((group) => ({
      ...group,
      items: (group.items || []).map((sub) => ({
        ...sub,
        icon: NAV_ICON_MAP[sub.icon] || FileText,
      })),
    })),
  };
}

// Stable identifier for the "Services" nav item, kept separate from
// its display `label`. The live services catalogue (ServicesDropdownPanel,
// desktop + mobile below) has to know which nav item it belongs to
// regardless of what an admin renames that item to (Admin > Website
// Pages > Site Header (Global) only edits `label`/`cta`/etc, never this
// field), so matching on `label === "Services"` would silently break
// the moment someone renamed it. `slug` is the one part of a nav item
// that admin edits don't touch.
//
// Fallback: content saved before `slug` existed has no such field on
// any item, so — for that content only — this still matches by the
// original "Services" label, exactly as before. Re-running
// PageContentSeeder (or re-adding the item from the admin editor with
// its `slug` set) upgrades a page off this fallback permanently.
const SERVICES_NAV_SLUG = "services";
function isServicesNav(item) {
  return item.slug === SERVICES_NAV_SLUG || (!item.slug && item.label === "Services");
}

/**
 * "Formation packages" > Register a business / More registration types.
 * Each item opens ONE specific service's /services/{slug} detail page — the
 * filing a visitor actually buys for that registration type — and shows its
 * live "From ₦X" price. Matched explicitly, by service slug, rather than by
 * "cheapest service in the type": most types also carry cheaper add-ons
 * (share certificates, MEMART / partnership-agreement / constitution
 * drafting, a trademark search), so the cheapest row is rarely the right one.
 *
 * Two ways an item can name its service:
 *   1. Its href is already "/services/{slug}" (the default content, and what
 *      an admin should enter in Admin > Website Pages > Site Header).
 *   2. Its href is a legacy "/business-registration#anchor" saved before that —
 *      LEGACY_ANCHOR_TO_SERVICE_SLUG maps each such anchor to the same service,
 *      so older saved content upgrades without being re-edited.
 * Slugs are Str::slug() of the service name in ServiceSeeder. An item whose
 * service is inactive/missing keeps its own href.
 */
const LEGACY_ANCHOR_TO_SERVICE_SLUG = {
  "business-name": "business-name-registration-filing",
  "private-ltd": "private-ltd-incorporation-filing",
  "plc": "plc-incorporation-filing",
  "reservation": "name-reservation-60-days",
  "llp": "llp-registration-filing",
  "ngo": "incorporated-trustees-registration-filing",
  "trademark": "trademark-registration-filing",
  "tin-vat": "tin-registration",
};

function serviceSlugForHref(href) {
  const value = href || "";
  if (value.startsWith("/services/")) return value.slice("/services/".length).split(/[?#]/)[0] || null;
  const anchor = value.split("#")[1];
  return anchor ? LEGACY_ANCHOR_TO_SERVICE_SLUG[anchor] ?? null : null;
}

/** The active service with this slug (needs a slug to route to), or null. */
function serviceBySlug(services, slug) {
  if (!slug) return null;
  return (services ?? []).find((s) => s.slug === slug) ?? null;
}

/**
 * Resolves every "Formation packages" registration item to its service (see
 * serviceSlugForHref above): href -> that service's /services/{slug} detail
 * page, plus a live "From ₦X" label when the service has a fixed price
 * (quote-only services, price === null, get the link but no price). Also
 * replaces the "Compare plans" group's placeholder items with the actual
 * active packages (name + real price + billing cycle + a link to that
 * package's own /packages/{slug} detail page, see PackageDetailController)
 * instead of hand-maintained figures that could drift out of sync with what
 * packages.tsx charges. Runs after resolveNavItem() on every nav item,
 * admin-edited or default, so it never depends on which source produced them.
 */
function withLivePricing(navItems, services, packages) {
  return navItems.map((item) => {
    if (!item.groups?.length) return item;

    return {
      ...item,
      groups: item.groups.map((group) => {
        if (group.heading === "Compare plans") {
          if (!packages?.length) return group;

          return {
            ...group,
            items: packages.slice(0, 3).map((pkg) => ({
              icon: LayoutGrid,
              label: pkg.name,
              sub: pkg.tagline || billingCycleLabel(pkg.billing_cycle),
              // Each package's own detail page (see PackageDetailController
              // / package-detail.tsx) — falls back to the plain listing
              // only for the unlikely case a package has no slug yet.
              href: pkg.slug ? "/packages/" + pkg.slug : "/packages",
              badge: pkg.is_featured ? "Best value" : undefined,
              priceLabel: formatNaira(pkg.price),
            })),
          };
        }

        return {
          ...group,
          items: group.items.map((subItem) => {
            const match = serviceBySlug(services, serviceSlugForHref(subItem.href));
            if (match === null) return subItem;

            const hasPrice = match.price !== null && match.price !== undefined;
            return {
              ...subItem,
              href: "/services/" + match.slug,
              ...(hasPrice ? { priceLabel: `From ${formatNaira(match.price)}` } : {}),
            };
          }),
        };
      }),
    };
  });
}

/* ─── Nav mega-menu data ─────────────────────────────────────────────── */
const DEFAULT_NAV_ITEMS = [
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
          { icon: FileText, label: "Business Name Registration", sub: "CAC cert in 24–48 hrs", href: "/services/business-name-registration-filing" },
          { icon: Building2, label: "Private Limited Company (Ltd)", sub: "Full RC incorporation", href: "/services/private-ltd-incorporation-filing", badge: "Popular" },
          { icon: Users, label: "Public Limited Company (Plc)", sub: "For publicly traded entities", href: "/services/plc-incorporation-filing" },
          { icon: Globe2, label: "Business Name Reservation", sub: "Check CAC availability instantly", href: "/services/name-reservation-60-days" },
        ],
      },
      {
        heading: "More registration types",
        items: [          
          { icon: Globe2, label: "Limited Liability Partnership (LLP)", sub: "Full incorporation", href: "/services/llp-registration-filing" },
          { icon: BookMarked, label: "Incorporated Trustee (NGO)", sub: "Non-profit & faith organisations", href: "/services/incorporated-trustees-registration-filing" },
          { icon: Star, label: "Trademark Registration", sub: "Protect your brand", href: "/services/trademark-registration-filing" },
          { icon: FileText, label: "TIN & VAT Registration", sub: "Compliance for businesses", href: "/services/tin-registration" },
        ],
      },
      {
        heading: "Compare plans",
        // Live-injected from the active packages table (see
        // withLivePricing() above) — same pattern as the "Services" nav
        // item's empty `groups` a few entries down: this array only
        // exists so admin edits to this heading/label don't need a
        // matching items list, since nothing here is ever rendered
        // as-is.
        items: [],
      },
    ],
    cta: { label: "See all packages", href: "/packages" },
  },
  {
    label: "Services",
    slug: "services",
    imgSrc: '',
    // Content intentionally minimal — the "Services" dropdown renders
    // live catalogue data via <ServicesDropdownPanel /> (see below,
    // desktop) and <ServicesDropdownPanel standalone /> (mobile,
    // MobileNavItem), matched via `slug` (see isServicesNav above), not
    // this nav_items data. An empty groups array only exists so the
    // dropdown chevron still renders for this item; editing this item's
    // `label` in Admin > Website Pages > Site Header (Global) renames
    // what's shown in the nav without affecting the live dropdown — its
    // `groups` still has no visible effect either way, since
    // ServicesDropdownPanel never reads them. Edit the service catalogue
    // instead (Admin > Services) to change what's actually listed.
    groups: [],
    cta: { label: "View all services", href: "/services" },
  },
  {
    label: "Resources",
    imgSrc: SavingsImg,
    groups: [
      {
        heading: "Learn",
        items: [
          { icon: BookOpen, label: "Blog & Business Guides", sub: "CAC tips, CAMA updates & more", href: "/blog" },
          { icon: BookOpen, label: "Knowledge Base", sub: "Step-by-step help guides", href: "/knowledge-base" },
          { icon: HelpCircle, label: "FAQs", sub: "Common questions answered", href: "/faqs" },
          { icon: FileText, label: "Document Templates", sub: "Resolutions, letters & forms", href: "/document-templates" },
        ],
      },
      {
        heading: "Get help",
        items: [
          { icon: Phone, label: "Talk to an Advisor", sub: "Free 15-min consultation", href: "#book-call" },
          { icon: Monitor, label: "Live Chat Support", sub: "Mon–Fri, 8am–6pm WAT", href: "/contacts" },
          { icon: MapPin, label: "Visit an Office", sub: "Lagos · Abuja · Port Harcourt", href: "/contacts" },
        ],
      },
    ],
    cta: { label: "Browse resources", href: "/blog" },
  },
  {
    label: "Contact us",
    imgSrc: '',
    groups: [
      {
        heading: "Get in touch",
        items: [
          { icon: Phone, label: "Talk to an Advisor", sub: "Free 15-min consultation", href: "#book-call" },
          { icon: Monitor, label: "Live Chat Support", sub: "Mon–Fri, 8am–6pm WAT", href: "/contacts" },
          { icon: MapPin, label: "Visit an Office", sub: "Lagos · Abuja · Port Harcourt", href: "/contacts" },
        ],
      },
    ],
    cta: { label: "Contact us", href: "/contacts" },
  },

];

const TRUST_POINTS = [
  "Instant CAC name availability check",
  "We handle all CAC paperwork for you",
  "Lifetime free business support, not just on day one",
];

/* ─── Cart link (icon + item-count badge) ────────────────────────────── */
/* ─── Social links (top stripe) ──────────────────────────────────────────
   Same backend source as the footer: the `socials` section of the global
   "site-footer" page (Admin > Website Pages > Site Footer (Global)),
   shared to every marketing page as the `footer` Inertia prop. Editing a
   link there updates the footer and this stripe together. `icon` uses the
   same keys as cta-footer.jsx's SOCIAL_ICON_MAP; unknown values fall back
   to Twitter, exactly like the footer. */
const SOCIAL_ICON_MAP = { Twitter, Linkedin, Facebook, Instagram };

function CartLink({ count, className = "" }) {
  return (
    <a
      href="/cart"
      aria-label={count > 0 ? `Cart, ${count} item${count === 1 ? "" : "s"}` : "Cart"}
      className={`relative flex h-9 w-9 items-center justify-center rounded-full text-[#0A1F1C]/75 transition-colors hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C] ${className}`}
    >
      <ShoppingCart size={17} />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#B3401F] px-1 text-[10px] font-bold text-white">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </a>
  );
}

/* ─── Dropdown panel ─────────────────────────────────────────────────── */
function DropdownPanel({ item, onClose, onBookCall }) {
  // Same backend value the header's own call button uses: Admin > Website
  // Pages > Site Header > "Header CTA button" > mobilePhone (shared as the
  // `header` prop). No phone set -> the "Call ..." line is simply omitted.
  const phone = usePage().props.header?.cta?.mobilePhone;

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
            <div key={group.heading} className="min-w-[230px] p-5">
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
                        onClick={(e) => {
                          if (subItem.href === "#book-call") {
                            e.preventDefault();
                            onClose?.();
                            onBookCall?.();
                          }
                        }}
                        className="group/item flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-[#373461]/5"
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#373461]/8 transition-colors group-hover/item:bg-[#373461]/15">
                          <Icon size={15} className="text-[#373461]" />
                        </span>
                        <span className="min-w-0 flex-1">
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
                          {/* Description on its own line(s); the price sits underneath it so
                              neither is squeezed into one row. */}
                          <span className="mt-0.5 block text-[12px] leading-snug text-[#0A1F1C]/45">{subItem.sub}</span>
                          {subItem.priceLabel && (
                            <span className="mt-1.5 block">
                              <span className="inline-block rounded-full bg-[#373461]/8 px-2 py-0.5 text-[11px] font-bold text-[#373461]">
                                {subItem.priceLabel}
                              </span>
                            </span>
                          )}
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
          {phone ? (
            <>
              Need help choosing? Call{" "}
              <span className="font-semibold text-[#0A1F1C]/60">{phone}</span>
            </>
          ) : (
            "Need help choosing? Talk to an advisor."
          )}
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
function MobileNavItem({ item, onBookCall }) {
  const [open, setOpen] = useState(false);

  if (!item.groups) {
    return (
      <a href="#" className="block py-3 text-[15px] font-medium text-[#0A1F1C]/80">
        {item.label}
      </a>
    );
  }

  // The item matched by isServicesNav() (identified via its stable
  // `slug`, not its display label) renders live catalogue data (see
  // ServicesDropdownPanel) instead of the static nav_items groups, same
  // as the desktop dropdown just below — keeps mobile and desktop
  // showing the same services regardless of what this item is labeled.
  if (isServicesNav(item)) {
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
            <div className="pb-3">
              <ServicesDropdownPanel standalone />
            </div>
          </div>
        </div>
      </div>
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
                          onClick={(e) => {
                            if (sub.href === "#book-call") {
                              e.preventDefault();
                              onBookCall?.();
                            }
                          }}
                          className="flex items-center justify-between gap-2.5 rounded-lg px-2 py-2 text-[14px] text-[#0A1F1C]/70 hover:bg-[#373461]/5 hover:text-[#373461]"
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon size={14} className="shrink-0 text-[#373461]/70" />
                            <span className="truncate">{sub.label}</span>
                            {sub.badge && (
                              <span className="shrink-0 rounded-full bg-[#D4A954]/15 px-2 py-0.5 text-[10px] font-bold text-[#D4A954]">
                                {sub.badge}
                              </span>
                            )}
                          </span>
                          {sub.priceLabel && (
                            <span className="shrink-0 rounded-full bg-[#373461]/8 px-2 py-0.5 text-[11px] font-bold text-[#373461]">
                              {sub.priceLabel}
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
export default function FormationHeader({ content: contentProp }) {
  const pageProps = usePage().props;
  const { auth } = pageProps;
  const header = contentProp ?? pageProps.header ?? {};

  const NAV_ITEMS = useMemo(() => {
    const resolved = header.nav_items?.length
      ? header.nav_items.map(resolveNavItem)
      : DEFAULT_NAV_ITEMS;
    return withLivePricing(resolved, pageProps.services, pageProps.packages);
  }, [header.nav_items, pageProps.services, pageProps.packages]);
  const stripe = header.stripe ?? {
    phone: "0207 112 8684",
    hours: "Mon - Fri: 9:00 AM - 6:00 PM GMT",
  };
  const cta = header.cta ?? {
    label: "Order a service",
    mobilePhone: "0800 123 4567",
  };

  const socials = (pageProps.footer?.socials ?? []).filter((s) => s?.href && s?.label);

  const [menuOpen, setMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState(null);
  const [businessName, setBusinessName] = useState("");
  const [checkState, setCheckState] = useState("idle");
  const navRef = useRef(null);
  const [scrolled, setScrolled] = useState(false);
  // The nav row is pinned (`fixed`) whenever the page is scrolled OR the
  // mobile drawer is open — forcing it while the drawer is open keeps it
  // (and the drawer, anchored below it) pinned in place regardless of
  // scroll position, rather than depending on window.scrollY, which can
  // become momentarily inaccurate while background scroll is locked.
  const headerFixed = scrolled || menuOpen;
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [bookCallOpen, setBookCallOpen] = useState(false);

  const getInitials = useInitials();

  const userMenu = auth.user ? (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="size-9 rounded-full p-1" aria-label="Account menu">
          <Avatar className="size-7 overflow-hidden rounded-full">
            <AvatarImage src={auth.user?.avatar} alt={auth.user?.name} />
            <AvatarFallback className="rounded-lg bg-neutral-200 text-black dark:bg-neutral-700 dark:text-white">
              {getInitials(auth.user?.name ?? '')}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="z-[80] w-56" align="end">
        <UserMenuContent user={auth.user} />
      </DropdownMenuContent>
    </DropdownMenu>
  ) : null;

  const [cartCount, setCartCount] = useState(0);
  useEffect(() => {
    setCartCount(getCartCount());
    return onCartChange(() => setCartCount(getCartCount()));
  }, []);

  // "Order a service" now goes to the /services listing, where each
  // service's own detail page handles adding it to the cart. The
  // OrderModal below stays mounted only so the post-sign-in resume
  // (consumeOrderModalResume) still works for in-progress orders.
  function openOrderModal() {
    setMenuOpen(false);
    router.visit("/services");
  }

  // Runs once on mount — if we're back here because order-modal.tsx just
  // sent the user off to sign in/up inline (see that file's doc comment
  // on why the round trip is necessary — Header isn't a persistent
  // Inertia layout, so it fully remounts on that redirect and loses the
  // "modal was open" state otherwise), reopen the modal. order-modal.tsx
  // recovers everything else it needs itself (auth off fresh page props,
  // any in-progress order off sessionStorage), so there's nothing more
  // to pass through here.
  useEffect(() => {
    if (consumeOrderModalResume()) {
      setOrderModalOpen(true);
    }
  }, []);

  // The mobile drawer no longer locks background scroll: the page stays
  // scrollable while it's open, with the drawer pinned on top via
  // `position: fixed` (it doesn't depend on scroll position, so nothing
  // needs to be frozen for it to stay put — see the z-index note below
  // for why it now reliably stays on top too).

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
      // initial={false}: the header is mounted again by every page, so a
      // 0.5s fade-in from opacity 0 made every navigation feel slow.
      initial={false}
      animate={{ opacity: 1 }}
      className="w-full font-sans bg-white border-b border-[#0A1F1C]/10 text-slate-800"
      ref={navRef}
    >
      {/* Note: this used to also animate `y` (translateY), but Framer
          Motion applies that via an inline `transform` style on this
          element, and any transformed ancestor becomes the containing
          block for `position: fixed` descendants per the CSS spec. The
          nav row below switches to `fixed top-0` once `scrolled` is
          true — with a transform on this header, that "fixed" nav was
          anchored to this header (which scrolls away with the page)
          instead of the viewport, so the header would scroll out of
          view and appear to vanish. Animating opacity only avoids
          Framer Motion ever setting a transform here. */}
      {/* 1. TOP UTILITY BAR */}
      {/* Note: this previously had a bare `sticky` class with no top/bottom
          offset — per the CSS spec, sticky positioning needs a threshold to
          know when to stick, so without one it behaves as static and never
          actually sticks. Removed as dead code; the bar underneath handles
          the "fixed on scroll" behavior via the `scrolled` state instead. */}
      {/* Premium treatment: deep charcoal-to-slate gradient (instead of flat
          slate-900), wider letter-spacing on the phone number, a dot
          divider instead of a bare "|", a vertical rule separating the
          socials from auth links, and a blue-gradient Register pill
          instead of a flat one.
          The phone icon uses the same plain, no-badge treatment as the
          social icons below (slate-400, hover:blue-400) so the two read as
          one consistent icon style rather than two different ones.
          Mobile: the row is `flex-nowrap` (no `gap-y`/wrap) with smaller
          gaps, icons and text below `sm`, so phone + socials + Login +
          Register stay on one line instead of collapsing to two. */}
      <div className="relative bg-gradient-to-r from-[#0B0A1A] via-[#14122a] to-[#0B0A1A] text-slate-300 text-xs py-2.5 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-nowrap justify-between items-center gap-x-2 sm:gap-x-4">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <a href={`tel:${stripe.phone}`} className="group flex items-center gap-1.5 text-slate-400 hover:text-blue-400 transition-colors min-w-0">
              <Phone size={12} className="shrink-0 sm:hidden" />
              <Phone size={13} className="shrink-0 hidden sm:block" />
              <span className="font-semibold tracking-[0.02em] whitespace-nowrap text-[11px] sm:text-xs text-slate-200 group-hover:text-blue-400">{stripe.phone}</span>
            </a>
            <span className="hidden md:inline h-1 w-1 rounded-full bg-slate-600" aria-hidden="true" />
            <span className="hidden md:inline text-slate-400 tracking-wide">{stripe.hours}</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            {socials.length > 0 && (
              <div className="flex items-center gap-2 sm:gap-3.5">
                {socials.map(({ icon, label, href }) => {
                  const Icon = SOCIAL_ICON_MAP[icon] || Twitter;
                  const external = /^https?:\/\//i.test(href);
                  return (
                    <a
                      key={label}
                      href={href}
                      aria-label={label}
                      title={label}
                      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      className="text-slate-400 hover:text-blue-400 transition-colors"
                    >
                      <Icon size={12} className="sm:hidden" />
                      <Icon size={13} className="hidden sm:block" />
                    </a>
                  );
                })}
              </div>
            )}
            { !auth.user && (
              <>
                {socials.length > 0 && <span className="h-3.5 w-px bg-slate-700" aria-hidden="true" />}
                <a href="/login" className="text-slate-200 hover:text-blue-400 font-medium tracking-wide transition-colors text-[11px] sm:text-xs whitespace-nowrap">
                  Login
                </a>
                <a
                  href="/register"
                  className="bg-gradient-to-r from-blue-500 to-blue-400 hover:from-blue-600 hover:to-blue-500 text-slate-950 font-bold px-2.5 py-1 sm:px-3.5 rounded-full tracking-wide shadow-sm shadow-blue-500/20 transition-all text-[11px] sm:text-xs whitespace-nowrap"
                >
                  Register
                </a>
              </>
            )}
          </div>
        </div>
      </div>
      <div className={`w-full bg-white/96 backdrop-blur-sm z-[70] transition-all duration-200 ${headerFixed ? 'fixed top-0 shadow-md border-b-0' : 'relative border-b border-slate-100'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex justify-between items-center">
          {/* Logo */}
          <a href="/" className="flex items-center space-x-2">
            <img
              src={Logo}
              alt="Formation"
              className={`h-auto transition-[width] duration-200 ease-out ${scrolled ? 'w-14 lg:w-16' : 'w-[4.5rem] lg:w-20'}`}
            />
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
                    <span>{item.label}</span>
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
                    {isActive && !isServicesNav(item) && item.groups && (
                      <DropdownPanel item={item} onClose={() => setActiveNav(null)} onBookCall={() => setBookCallOpen(true)} />
                    )}
                  </AnimatePresence>
                  {isActive && isServicesNav(item) && (
                    <ServicesDropdownPanel />
                  )}
                </div>
              );
            })}
          </div>

          {/* Right actions */}
          <div className="hidden items-center gap-3 lg:flex">
            <CartLink count={cartCount} />
            {userMenu}
            <button
              type="button"
              onClick={openOrderModal}
              className="rounded-full bg-[#373461] px-5 py-2.5 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#423d9c] active:scale-95"
            >
              {cta.label}
            </button>
          </div>

          {/* Mobile hamburger + cart */}
          <div className="flex items-center gap-1 lg:hidden">
            <CartLink count={cartCount} />
            {userMenu}
            <button
              className="text-[#0A1F1C]"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </div>
      {/* Spacer: the nav row above switches to `fixed` once `headerFixed`
          is true, taking it out of document flow. Without this, the page
          content below would jump up by the header's height (h-16) every
          time that happens. */}
      {headerFixed && <div className="h-16" aria-hidden="true" />}

      {/* ── Mobile menu ──
          This panel is `position: fixed`, anchored to the viewport at
          `top-16` (the nav row's height), not a normal in-flow sibling.
          z-[70]: kept in step with the nav row above it, and above the
          cookie consent banner (z-[60]) and guest chat widget (z-50) —
          the mobile nav should always be the topmost UI, not obscured
          by either of those.
          Its own max-height + overflow-y-auto lets long menus scroll
          internally instead of running off the bottom of the screen;
          the page behind is left free to scroll normally. */}
      <div
        style={{
          display: "grid",
          gridTemplateRows: menuOpen ? "1fr" : "0fr",
          transition: "grid-template-rows 0.35s ease",
        }}
        className={`fixed inset-x-0 top-16 z-[70] bg-white lg:hidden ${menuOpen ? 'border-t border-[#0A1F1C]/8 shadow-lg' : ''}`}
      >
        <div style={{ overflow: "hidden" }}>
          <div className="max-h-[calc(100vh-4rem)] overflow-y-auto overscroll-contain">
            <div className="px-6 py-4 space-y-1">
              {NAV_ITEMS.map((item) => (
                <MobileNavItem key={item.label} item={item} onBookCall={() => { setMenuOpen(false); setBookCallOpen(true); }} />
              ))}
              <div className="pt-4 space-y-3 border-t border-[#0A1F1C]/6 mt-2">
                <a
                  href={`tel:${cta.mobilePhone}`}
                  className="flex items-center gap-2 text-[15px] font-medium text-[#0A1F1C]/70"
                >
                  <Phone size={15} className="text-[#373461]" />
                  {cta.mobilePhone}
                </a>
                <button
                  type="button"
                  onClick={openOrderModal}
                  className="w-full rounded-full bg-[#373461] px-5 py-3 text-[15px] font-semibold text-white"
                >
                  {cta.label}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {orderModalOpen && (
          <OrderModal onClose={() => setOrderModalOpen(false)} />
        )}
      </AnimatePresence>
      {bookCallOpen && <BookCallModal onClose={() => setBookCallOpen(false)} />}
      <CookieConsentBanner />
      {/* Mounted here (not per-page) so every marketing page that renders
          FormationHeader gets the chat widget automatically — it was
          previously only added to welcome.tsx directly. */}
      <GuestChatWidget />
    </motion.header>


  );
}