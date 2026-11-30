import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, Check, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
    getCartDomain,
    getCartItems,
    getCartPackageId,
    getCartServiceDomain,
    clearCart,
    onCartChange,
} from '@/lib/cart';
import { formatNaira } from '@/lib/package-display';

/**
 * Fixed, full-width "cart ribbon" along the bottom edge of the screen.
 *
 * Appears as soon as something is added to the session cart (lib/cart.js)
 * and shows what was just added (name, price, checked domain), the cart
 * totals (item count + subtotal) and a Continue button to /cart, where the
 * guest-friendly checkout lives. It stays while the cart has items, on every
 * page it is mounted on (see app.tsx — public pages and the client portal;
 * never admin or auth pages), and hides itself on the cart / checkout pages
 * where the same information is already on screen.
 *
 * DISMISS — the × hides the ribbon for the items currently in the cart; it
 * comes back the next time something NEW is added (remembered in
 * sessionStorage so it survives full page loads). While it is showing it
 * publishes its height as `--cart-ribbon-h` on <html>, so a page can reserve
 * that space (app.tsx's public layout adds a spacer under the footer).
 *
 * LAYERING — z-[55]: above the floating chat launchers (z-50) and below the
 * cookie banner (z-[60]) and header (z-[70]), the same precedence the cookie
 * banner already uses over the chat launcher. The launcher is reachable again
 * once the ribbon is dismissed.
 *
 * CATALOG — the cart holds ids only, so names/prices are resolved from the
 * `services` / `packages` props, exactly like cart.tsx. Some pages (e.g. the
 * client Browse page) pass their own `services` prop, so every list seen is
 * remembered by id and an item resolves even when the current page's prop
 * doesn't contain it.
 */

const DISMISS_KEY = 'cart_ribbon_dismissed';

const catalog = {
    services: new Map<number, any>(),
    packages: new Map<number, any>(),
};

// Module-level so they survive the ribbon being remounted when navigation
// swaps layouts (public page <-> client portal).
let knownKeys: Set<string> | null = null;
let lastAddedKey: string | null = null;
let ribbonShown = false;

function cartKeys(): string[] {
    const packageId = getCartPackageId();
    return [
        ...getCartItems().map((item: any) => `s:${item.service_id}`),
        ...(packageId ? [`p:${packageId}`] : []),
    ];
}

/** Notes which key was added most recently, by diffing against the last cart we saw. */
function trackAdds() {
    const keys = cartKeys();
    if (knownKeys === null) {
        // First look (page load): the newest item in the cart stands in for "last added".
        lastAddedKey = keys[keys.length - 1] ?? null;
    } else {
        const added = keys.filter((key) => !knownKeys!.has(key));
        if (added.length > 0) lastAddedKey = added[added.length - 1];
    }
    knownKeys = new Set(keys);
    if (lastAddedKey && !knownKeys.has(lastAddedKey)) {
        lastAddedKey = keys[keys.length - 1] ?? null;
    }
}

function readDismissed(): string[] {
    try {
        const parsed = JSON.parse(window.sessionStorage.getItem(DISMISS_KEY) || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeDismissed(keys: string[]) {
    try {
        window.sessionStorage.setItem(DISMISS_KEY, JSON.stringify(keys));
    } catch {
        /* storage unavailable — the ribbon just comes back on the next page */
    }
}

type RibbonItem = {
    key: string;
    name: string;
    price: number | null;
    domain: string | null;
    isPackage: boolean;
};

export default function CartRibbon() {
    const page = usePage();
    const { services, packages } = page.props as any;

    const [, setTick] = useState(() => {
        trackAdds();
        return 0;
    });
    const [mounted, setMounted] = useState(false);
    const [dismissed, setDismissed] = useState<string[]>([]);
    const [entered, setEntered] = useState(ribbonShown);
    const [confirmingClear, setConfirmingClear] = useState(false);
    const ribbonRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setMounted(true);
        setDismissed(readDismissed());
        return onCartChange(() => {
            trackAdds();
            setDismissed(readDismissed());
            setTick((t) => t + 1);
        });
    }, []);

    if (Array.isArray(services)) for (const s of services) catalog.services.set(s.id, s);
    if (Array.isArray(packages)) for (const p of packages) catalog.packages.set(p.id, p);

    // Resolve the cart's ids to something displayable.
    const items: RibbonItem[] = [];
    for (const entry of getCartItems() as any[]) {
        const svc = catalog.services.get(entry.service_id);
        if (!svc) continue;
        const carried = getCartServiceDomain(entry.service_id);
        items.push({
            key: `s:${entry.service_id}`,
            name: svc.name,
            // The standalone domain service has no catalog price: the checked domain's price is used.
            price: svc.price ?? carried?.price ?? null,
            domain: carried?.name ?? null,
            isPackage: false,
        });
    }
    const packageId = getCartPackageId();
    const pkg = packageId ? catalog.packages.get(packageId) : null;
    if (pkg) {
        items.push({
            key: `p:${packageId}`,
            name: pkg.name,
            price: pkg.price ?? null,
            domain: getCartDomain()?.name ?? null,
            isPackage: true,
        });
    }

    const path = String(page.url || '').split('?')[0];
    const onCheckoutPage = /(^|\/)cart(\/|$)/.test(path);
    const hasNewItems = items.some((item) => !dismissed.includes(item.key));
    const show = mounted && items.length > 0 && hasNewItems && !onCheckoutPage;

    // Slide up on first appearance; stay put if it was already showing on the previous page.
    useEffect(() => {
        if (!show) {
            setEntered(false);
            return;
        }
        const id = requestAnimationFrame(() => {
            ribbonShown = true;
            setEntered(true);
        });
        return () => cancelAnimationFrame(id);
    }, [show]);

    // Publish the ribbon's height so pages can reserve room for it.
    useEffect(() => {
        const el = ribbonRef.current;
        if (!show || !el) return;
        const root = document.documentElement;
        const publish = () => root.style.setProperty('--cart-ribbon-h', `${el.offsetHeight}px`);
        publish();
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(publish) : null;
        observer?.observe(el);
        return () => {
            observer?.disconnect();
            root.style.removeProperty('--cart-ribbon-h');
        };
    }, [show]);

    if (!show) {
        if (mounted && items.length === 0) ribbonShown = false;
        return null;
    }

    const priced = items.filter((item) => item.price !== null && item.price !== undefined);
    const quoteCount = items.length - priced.length;
    const subtotal = priced.reduce((sum, item) => sum + Number(item.price || 0), 0);
    const featured = items.find((item) => item.key === lastAddedKey) ?? items[items.length - 1];
    const others = items.length - 1;
    const countLabel = `${items.length} ${items.length === 1 ? 'item' : 'items'} in cart`;
    const subtotalLabel =
        priced.length > 0 ? formatNaira(subtotal) : 'Quote after assessment';

    function handleClear() {
        // Empties the whole session cart (services + package); the ribbon
        // disappears on its own once the cart is empty.
        clearCart();
        setConfirmingClear(false);
    }

    function dismiss() {
        const keys = items.map((item) => item.key);
        writeDismissed(keys);
        setDismissed(keys);
    }

    return (
        <div
            ref={ribbonRef}
            role="region"
            aria-label="Cart summary"
            className={`fixed inset-x-0 bottom-0 z-[55] w-full border-t border-gray-200 bg-white text-[#0A1F1C] shadow-[0_-6px_28px_rgba(15,23,42,0.10)] transition-transform duration-300 ease-out ${
                entered ? 'translate-y-0' : 'translate-y-full'
            }`}
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
            <button
                type="button"
                onClick={dismiss}
                aria-label="Hide cart summary"
                className="absolute right-2 top-2 rounded-full p-1.5 text-[#0A1F1C]/35 transition-colors hover:bg-gray-100 hover:text-[#0A1F1C] sm:right-3 sm:top-3"
            >
                <X size={18} />
            </button>

            <div className="flex w-full flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:gap-6 sm:px-6 sm:py-7 lg:px-10">
                {/* Item details */}
                <div className="flex min-w-0 flex-1 items-center gap-3 pr-8 sm:gap-4 sm:pr-0">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#373461]/10 text-[#373461] sm:h-14 sm:w-14">
                        <Check size={22} />
                    </span>
                    <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-[#B8911F]">
                            Added to cart
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[15px] font-semibold leading-snug sm:text-[18px]">
                            <span className="min-w-0 break-words sm:truncate">{featured.name}</span>
                            {featured.isPackage && (
                                <span className="shrink-0 rounded-full bg-[#373461]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#373461]">
                                    Package
                                </span>
                            )}
                        </p>
                        <p className="mt-0.5 text-[14px] font-bold text-[#373461] sm:text-[15px]">
                            {featured.price !== null && featured.price !== undefined
                                ? formatNaira(featured.price)
                                : 'Quote needed'}
                        </p>
                        {featured.domain && (
                            <p className="mt-0.5 break-all text-[12.5px] text-[#0A1F1C]/55 sm:truncate">
                                Domain: {featured.domain}
                            </p>
                        )}
                    </div>
                </div>

                {/* Cart details + Continue: one row on phones (details left, button right) */}
                <div className="flex items-center justify-between gap-4 border-t border-gray-100 pt-4 sm:shrink-0 sm:gap-8 sm:border-t-0 sm:pt-0">
                    <div className="min-w-0 sm:border-l sm:border-gray-200 sm:pl-8 sm:text-right">
                        <p className="text-[12px] text-[#0A1F1C]/55 sm:text-[13px]">
                            {countLabel}
                            {others > 0 ? ` (+${others} more)` : ''}
                        </p>
                        <p className="text-[16px] font-bold leading-tight sm:text-[20px]">
                            {priced.length > 0 && (
                                <span className="mr-1.5 text-[12px] font-medium text-[#0A1F1C]/55 sm:text-[13px]">
                                    Subtotal
                                </span>
                            )}
                            <span>{subtotalLabel}</span>
                        </p>
                        {priced.length > 0 && quoteCount > 0 && (
                            <p className="text-[11.5px] text-[#0A1F1C]/50">+ {quoteCount} to be quoted</p>
                        )}
                        {confirmingClear ? (
                            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[12px] sm:justify-end">
                                <span className="text-[#0A1F1C]/60">Remove everything?</span>
                                <button type="button" onClick={handleClear} className="font-semibold text-[#B3401F] hover:underline">
                                    Yes, clear
                                </button>
                                <button type="button" onClick={() => setConfirmingClear(false)} className="font-semibold text-[#373461] hover:underline">
                                    Keep
                                </button>
                            </p>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setConfirmingClear(true)}
                                className="mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-[#0A1F1C]/50 transition-colors hover:text-[#B3401F]"
                            >
                                <Trash2 size={12} /> Clear cart
                            </button>
                        )}
                    </div>

                    {/* Inertia <Link>, not <a>: a plain anchor reloads the whole app. */}
                    <Link
                        href="/cart"
                        className="flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#373461] px-6 py-3 text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-[#2b2950] sm:px-9 sm:py-3.5 sm:text-[15px]"
                    >
                        Continue <ArrowRight size={16} />
                    </Link>
                </div>
            </div>
        </div>
    );
}
