import { formatMoney } from '@/lib/currency';
import { useCheckoutCopy } from '@/lib/use-checkout-copy';
import { useEffect, useState } from 'react';
import axios from 'axios';
import { CheckCircle2, Loader2, Search, XCircle } from 'lucide-react';
import { store } from '@/routes/domain-name-search';

export type DomainSearchResult = {
    id: number;
    domain: string;
    available: boolean | null;
    premium: boolean;
    price: number | string | null;
};

type Props = {
    /**
     * Changing this remounts the field's internal state — used by callers
     * (welcome page, order wizard) that want a fresh field without
     * unmounting the whole tree. See DomainSearchBlock's usage.
     */
    resetKey?: string | number;
    /**
     * Fired with the successful search result whenever one comes back,
     * or null when the field is cleared/reset. Callers that have nothing
     * to attach the result to (e.g. the marketing page) pass a no-op.
     */
    onChange?: (result: DomainSearchResult | null) => void;
    /**
     * 'dark' (default) matches the welcome page's dark section
     * (DomainSearchBlock) — white input on a dark card, light message
     * text. 'light' matches the order wizard's white card — dark input
     * border, dark message text. Same component either way, just the
     * palette swapped so status text stays legible on both backgrounds.
     */
    theme?: 'dark' | 'light';
};

// Allows multi-label TLDs like .com.ng / .org.ng, not just a single
// ".xx" suffix — matches the backend's validation regex.
const DOMAIN_PATTERN = /^[a-z0-9-]+(\.[a-z]{2,})+$/i;

const DEFAULT_COPY = {
    placeholder: 'yourbusiness.com.ng',
    checkLabel: 'Check',
    invalidError: 'Enter a domain like yourbusiness.com.ng',
    unavailableError: 'The domain check service is temporarily unavailable. Please try again shortly.',
    genericError: 'Something went wrong checking that domain. Please try again.',
    availableLead: 'is available',
    premiumNote: '(premium)',
    takenText: 'is already taken',
};

function DomainSearchFieldInner({
    onChange,
    theme = 'dark',
}: {
    onChange: (result: DomainSearchResult | null) => void;
    theme?: 'dark' | 'light';
}) {
    const copy = useCheckoutCopy('domain_search', DEFAULT_COPY);
    const [domain, setDomain] = useState('');
    const [checking, setChecking] = useState(false);
    const [result, setResult] = useState<DomainSearchResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        const trimmed = domain.trim().toLowerCase();
        if (!DOMAIN_PATTERN.test(trimmed)) {
            setError(copy.invalidError);
            setResult(null);
            onChange(null);
            return;
        }

        setChecking(true);
        setError(null);

        try {
            const { data } = await axios.post(store.url(), { domain: trimmed });

            if (!data.succeeded) {
                setError(data.message ?? copy.unavailableError);
                setResult(null);
                onChange(null);
                return;
            }

            const next: DomainSearchResult = {
                id: data.id,
                domain: data.domain,
                available: data.available,
                premium: data.premium,
                price: data.price,
            };
            setResult(next);
            onChange(next);
        } catch {
            setError(copy.genericError);
            setResult(null);
            onChange(null);
        } finally {
            setChecking(false);
        }
    };

    return (
        <div>
            <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
                <input
                    type="text"
                    value={domain}
                    onChange={(e) => {
                        setDomain(e.target.value);
                        if (result) {
                            setResult(null);
                            onChange(null);
                        }
                    }}
                    placeholder={copy.placeholder}
                    disabled={checking}
                    className={
                        theme === 'dark'
                            ? 'w-full rounded-lg border border-white/15 bg-white px-3 py-2.5 text-[13.5px] outline-none focus:border-[#D4A954] disabled:opacity-60'
                            : 'w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2.5 text-[13.5px] outline-none focus:border-[#373461] disabled:opacity-60'
                    }
                />
                <button
                    type="submit"
                    disabled={checking || !domain.trim()}
                    className={
                        theme === 'dark'
                            ? 'flex w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#D4A954] px-4 py-2.5 text-[13px] font-semibold text-[#0A1F1C] transition hover:bg-[#c69a44] disabled:opacity-50 sm:w-auto'
                            : 'flex w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#373461] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#2b285099] disabled:opacity-50 sm:w-auto'
                    }
                >
                    {checking ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                    <span>{copy.checkLabel}</span>
                </button>
            </form>

            {error && (
                <p className={`mt-2 text-[12px] ${theme === 'dark' ? 'text-red-400' : 'text-[#B3401F]'}`}>{error}</p>
            )}

            {result && !error && (
                <div className="mt-2 flex items-center gap-1.5 text-[12.5px]">
                    {result.available ? (
                        <>
                            <CheckCircle2
                                size={14}
                                className={`shrink-0 ${theme === 'dark' ? 'text-emerald-400' : 'text-[#373461]'}`}
                            />
                            <span className={theme === 'dark' ? 'text-white/80' : 'text-[#0A1F1C]/70'}>
                                <span className={`font-medium ${theme === 'dark' ? '' : 'text-[#0A1F1C]'}`}>{result.domain}</span> {copy.availableLead}
                                {result.price ? ` — ${formatMoney(result.price)}${result.premium ? ` ${copy.premiumNote}` : ''}` : ''}
                            </span>
                        </>
                    ) : (
                        <>
                            <XCircle size={14} className={`shrink-0 ${theme === 'dark' ? 'text-white/40' : 'text-[#B3401F]'}`} />
                            <span className={theme === 'dark' ? 'text-white/60' : 'text-[#0A1F1C]/60'}>
                                <span className={`font-medium ${theme === 'dark' ? '' : 'text-[#0A1F1C]'}`}>{result.domain}</span> {copy.takenText}
                            </span>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

export default function DomainSearchField({ resetKey, onChange = () => {}, theme = 'dark' }: Props) {
    // Remount the inner field (and its local state) whenever resetKey
    // changes, rather than trying to imperatively clear it.
    const [key, setKey] = useState(resetKey);

    useEffect(() => {
        setKey(resetKey);
    }, [resetKey]);

    return <DomainSearchFieldInner key={String(key)} onChange={onChange} theme={theme} />;
}