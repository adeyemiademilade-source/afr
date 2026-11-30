import { router } from '@inertiajs/react';

/**
 * Display currency. Prices are stored, quoted and CHARGED in naira; visitors
 * outside Nigeria see an approximate local amount instead (picked from their
 * IP's country, or from the switcher). The server decides which currency and
 * rate (App\Support\DisplayCurrency) and shares them as the `currency` prop.
 *
 * Like lib/cart.js, this keeps a small in-memory copy hydrated from the shared
 * prop (initial load + every Inertia navigation), so the plain formatter
 * functions the pages already use (formatNaira, naira, ...) can convert without
 * each one needing a hook.
 */

export type CurrencyInfo = {
    base: string;
    code: string;
    /** Units of `code` per 1 unit of `base`. */
    rate: number;
    locale: string;
    /** True when the visitor picked the currency in the switcher. */
    chosen: boolean;
    options: { code: string; name: string }[];
};

let current: CurrencyInfo = {
    base: 'NGN',
    code: 'NGN',
    rate: 1,
    locale: 'en-NG',
    chosen: false,
    options: [],
};

export function hydrateCurrency(next?: Partial<CurrencyInfo> | null) {
    if (next && typeof next.code === 'string' && Number.isFinite(Number(next.rate)) && Number(next.rate) > 0) {
        current = { ...current, ...next, rate: Number(next.rate) } as CurrencyInfo;
    }
}

export function getCurrency(): CurrencyInfo {
    return current;
}

export function isConverted(): boolean {
    return current.code !== current.base;
}

function toNumber(value: unknown): number {
    const n = Number(value ?? 0);
    return Number.isFinite(n) ? n : 0;
}

/** Always naira — what the customer is actually charged. */
export function formatBase(value: number | string | null | undefined): string {
    return `₦${toNumber(value).toLocaleString()}`;
}

/**
 * A naira amount in the visitor's display currency. The rate is indicative;
 * that is disclosed by <CurrencyNote /> and the switcher tooltip, so the amount
 * itself carries no "≈" prefix. `approx` is accepted for backwards
 * compatibility and ignored.
 */
export function formatMoney(value: number | string | null | undefined, options: { approx?: boolean } = {}): string {
    const naira = toNumber(value);

    if (!isConverted()) {
        return formatBase(naira);
    }

    const converted = naira * current.rate;
    const digits = Math.abs(converted) >= 100 ? 0 : 2;

    try {
        const text = new Intl.NumberFormat(current.locale, {
            style: 'currency',
            currency: current.code,
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
        }).format(converted);

        return text;
    } catch {
        // Unknown currency/locale in this browser: show the real price.
        return formatBase(naira);
    }
}

/**
 * For hard-coded marketing copy ("₦15,000", "From ₦250,000", prose that quotes a
 * price): converts every naira PRICE in the text to the display currency.
 * Thresholds written as "₦25 million" / "₦25m" are left alone — they are legal
 * limits in naira, not prices — and so is a bare ₦0. Does nothing while prices
 * are shown in naira.
 */
const NAIRA_PRICE = /₦\s?(\d{1,3}(?:,\d{3})+|\d+)(?![\d,]*\d)(?!\.\d)(?!\s?(?:million|billion|trillion|thousand|m\b|bn\b|k\b))/gi;

export function localizeNairaText<T extends string | null | undefined>(text: T): T {
    if (!text || !isConverted()) {
        return text;
    }

    return text.replace(NAIRA_PRICE, (match, digits: string) => {
        const amount = Number(digits.replace(/,/g, ''));

        return amount > 0 ? formatMoney(amount) : match;
    }) as T;
}

/** Saves the visitor's choice and reloads so every price re-renders. */
export function chooseCurrency(code: string) {
    router.post(
        '/currency',
        { currency: code },
        {
            preserveScroll: true,
            onSuccess: () => window.location.reload(),
        },
    );
}

function initialPageProps(): any {
    try {
        const script = document.querySelector('script[data-page="app"][type="application/json"]');
        return script ? JSON.parse(script.textContent ?? '{}').props : null;
    } catch {
        return null;
    }
}

if (typeof window !== 'undefined') {
    hydrateCurrency(initialPageProps()?.currency);
    router.on('navigate', (event) => hydrateCurrency((event.detail.page.props as any).currency));
}
