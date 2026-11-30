import { usePage } from '@inertiajs/react';
import { Globe } from 'lucide-react';
import { chooseCurrency, type CurrencyInfo } from '@/lib/currency';

/**
 * Display-currency picker for the header / portal sidebar. Prices are shown in
 * the chosen currency as an estimate; payments are always taken in naira — the
 * title spells that out.
 */
export default function CurrencySwitcher({ className = '', tone = 'light' }: { className?: string; tone?: 'light' | 'dark' }) {
    const { currency } = usePage<{ currency?: CurrencyInfo }>().props;

    if (!currency || !currency.options?.length) {
        return null;
    }

    return (
        <label
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-sm ${
                tone === 'dark' ? 'border-white/15 text-white/70 hover:text-white' : 'border-neutral-200 text-[#0A1F1C]'
            } ${className}`}
            title={`Prices in ${currency.code} are approximate. You are charged in ${currency.base}.`}
        >
            <Globe className="size-4 shrink-0 opacity-70" aria-hidden />
            <span className="sr-only">Display currency</span>
            <select
                value={currency.code}
                onChange={(e) => chooseCurrency(e.target.value)}
                className="cursor-pointer bg-transparent text-sm font-medium focus:outline-none"
            >
                {currency.options.map((option) => (
                    <option key={option.code} value={option.code} className="text-[#0A1F1C]">
                        {option.code}
                    </option>
                ))}
            </select>
        </label>
    );
}
