import { usePage } from '@inertiajs/react';
import type { CurrencyInfo } from '@/lib/currency';

/**
 * One-line disclosure for pages that lead to payment: shown only while prices
 * are displayed in a converted currency.
 */
export default function CurrencyNote({ className = '' }: { className?: string }) {
    const { currency } = usePage<{ currency?: CurrencyInfo }>().props;

    if (!currency || currency.code === currency.base) {
        return null;
    }

    return (
        <p className={`text-xs text-neutral-500 ${className}`}>
            Prices in {currency.code} are approximate and for reference. You will be charged in {currency.base}; your bank
            applies its own exchange rate.
        </p>
    );
}
