import { formatMoney } from '@/lib/currency';
import { useCheckoutCopy } from '@/lib/use-checkout-copy';
import { useEffect, useState } from 'react';
import axios from 'axios';
import { CheckCircle2, Loader2, Search, XCircle } from 'lucide-react';
import { extensions } from '@/routes/domain-name-search';

export type DomainSearchResult = {
    id: number;
    domain: string;
    available: boolean | null;
    premium: boolean;
    price: number | string | null;
};

type ExtensionResult = {
    tld: string; // display form, e.g. ".com.ng"
    domain: string;
    succeeded: boolean;
    id?: number | null;
    available: boolean | null;
    premium: boolean;
    price: number | null;
    message?: string | null;
};

type Props = {
    /**
     * Changing this remounts the field's internal state — same contract
     * as DomainSearchField's resetKey, used when the wizard swaps to a
     * different package/service.
     */
    resetKey?: string | number;
    /**
     * Fired with the picked extension's result once the client selects
     * one from the list, or null when the field is reset/changed. Same
     * shape as DomainSearchField's onChange so this drops into the same
     * slot in the order wizard without changing how the caller consumes
     * the result.
     */
    onChange?: (result: DomainSearchResult | null) => void;
    /**
     * 'light' matches the order wizard's white card. 'dark' is available
     * for parity with DomainSearchField but isn't used anywhere yet.
     */
    theme?: 'dark' | 'light';
};

// Base label only — no dots. The TLD comes from the server's own
// DomainTldPrice catalog, never from what's typed here.
const LABEL_PATTERN = /^[a-z0-9-]{2,63}$/i;

const DEFAULT_COPY = {
    placeholder: 'yourbusiness',
    checkLabel: 'Check',
    invalidError: 'Enter just the name — e.g. yourbusiness, no dots or extension.',
    unavailableError: 'Could not check extensions right now. Please try again.',
    genericError: 'Something went wrong checking that name. Please try again.',
    pickHint: 'Pick an extension — price shown is the standard registration fee, live from availability.',
    unavailableLabel: 'Unavailable to check',
    availableLabel: 'Available',
    takenLabel: 'Taken',
    premiumNote: '(premium)',
    selectedLabel: 'Selected:',
};

function ExtensionPickerInner({
    onChange,
    theme = 'light',
}: {
    onChange: (result: DomainSearchResult | null) => void;
    theme?: 'dark' | 'light';
}) {
    const copy = useCheckoutCopy('domain_extensions', DEFAULT_COPY);
    const [label, setLabel] = useState('');
    const [checking, setChecking] = useState(false);
    const [results, setResults] = useState<ExtensionResult[] | null>(null);
    const [selectedDomain, setSelectedDomain] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        const trimmed = label.trim().toLowerCase();
        if (!LABEL_PATTERN.test(trimmed)) {
            setError(copy.invalidError);
            setResults(null);
            setSelectedDomain(null);
            onChange(null);
            return;
        }

        setChecking(true);
        setError(null);
        setSelectedDomain(null);
        onChange(null);

        try {
            const { data } = await axios.post(extensions.url(), { label: trimmed });

            if (!data.succeeded || !Array.isArray(data.results) || data.results.length === 0) {
                setError(copy.unavailableError);
                setResults(null);
                return;
            }

            setResults(data.results as ExtensionResult[]);
        } catch {
            setError(copy.genericError);
            setResults(null);
        } finally {
            setChecking(false);
        }
    };

    function pick(r: ExtensionResult) {
        if (!r.succeeded || !r.available || !r.id) return;
        setSelectedDomain(r.domain);
        onChange({
            id: r.id,
            domain: r.domain,
            available: r.available,
            premium: r.premium,
            price: r.price,
        });
    }

    const border = theme === 'dark' ? 'border-white/15' : 'border-[#0A1F1C]/12';
    const focusBorder = theme === 'dark' ? 'focus:border-[#D4A954]' : 'focus:border-[#373461]';
    const inputBg = theme === 'dark' ? 'bg-white' : '';
    const mutedText = theme === 'dark' ? 'text-white/60' : 'text-[#0A1F1C]/50';
    const strongText = theme === 'dark' ? 'text-white' : 'text-[#0A1F1C]';

    return (
        <div>
            <form onSubmit={submit} className="flex gap-2">
                <input
                    type="text"
                    value={label}
                    onChange={(e) => {
                        setLabel(e.target.value);
                        if (results) {
                            setResults(null);
                            setSelectedDomain(null);
                            onChange(null);
                        }
                    }}
                    placeholder={copy.placeholder}
                    disabled={checking}
                    className={`w-full rounded-lg border ${border} ${inputBg} px-3 py-2.5 text-[13.5px] outline-none ${focusBorder} disabled:opacity-60`}
                />
                <button
                    type="submit"
                    disabled={checking || !label.trim()}
                    className={
                        theme === 'dark'
                            ? 'flex shrink-0 items-center gap-1.5 rounded-lg bg-[#D4A954] px-4 py-2.5 text-[13px] font-semibold text-[#0A1F1C] transition hover:bg-[#c69a44] disabled:opacity-50'
                            : 'flex shrink-0 items-center gap-1.5 rounded-lg bg-[#373461] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#2b285099] disabled:opacity-50'
                    }
                >
                    {checking ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                    <span>{copy.checkLabel}</span>
                </button>
            </form>

            {error && <p className={`mt-2 text-[12px] ${theme === 'dark' ? 'text-red-400' : 'text-[#B3401F]'}`}>{error}</p>}

            {results && !error && (
                <div className="mt-3 space-y-1.5">
                    <p className={`text-[11px] uppercase tracking-wide ${mutedText}`}>
                        {copy.pickHint}
                    </p>
                    {results.map((r) => {
                        const disabled = !r.succeeded || !r.available;
                        const isSelected = selectedDomain === r.domain;
                        return (
                            <button
                                key={r.domain}
                                type="button"
                                onClick={() => pick(r)}
                                disabled={disabled}
                                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                                    isSelected
                                        ? theme === 'dark'
                                            ? 'border-[#D4A954] bg-[#D4A954]/10'
                                            : 'border-[#373461] bg-[#373461]/5'
                                        : border
                                } ${disabled ? 'opacity-50' : theme === 'dark' ? 'hover:border-white/30' : 'hover:border-[#373461]/40'}`}
                            >
                                <span className="flex items-center gap-1.5 text-[13px]">
                                    {!r.succeeded ? (
                                        <XCircle size={14} className={mutedText} />
                                    ) : r.available ? (
                                        <CheckCircle2 size={14} className={theme === 'dark' ? 'text-emerald-400' : 'text-[#373461]'} />
                                    ) : (
                                        <XCircle size={14} className={theme === 'dark' ? 'text-white/40' : 'text-[#B3401F]'} />
                                    )}
                                    <span className={`font-medium ${strongText}`}>{r.tld}</span>
                                    <span className={mutedText}>
                                        {!r.succeeded ? r.message ?? copy.unavailableLabel : r.available ? copy.availableLabel : copy.takenLabel}
                                    </span>
                                </span>
                                <span className={`text-[13px] font-semibold ${strongText}`}>
                                    {r.price != null
                                        ? `${formatMoney(r.price)}${r.premium ? ` ${copy.premiumNote}` : ''}`
                                        : r.succeeded
                                        ? '—'
                                        : ''}
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}

            {selectedDomain && (
                <p className={`mt-2 text-[12.5px] ${mutedText}`}>
                    {copy.selectedLabel} <span className={`font-medium ${strongText}`}>{selectedDomain}</span>
                </p>
            )}
        </div>
    );
}

export default function DomainExtensionPicker({ resetKey, onChange = () => {}, theme = 'light' }: Props) {
    // Remount the inner field (and its local state) whenever resetKey
    // changes, rather than trying to imperatively clear it — mirrors
    // DomainSearchField.
    const [key, setKey] = useState(resetKey);

    useEffect(() => {
        setKey(resetKey);
    }, [resetKey]);

    return <ExtensionPickerInner key={String(key)} onChange={onChange} theme={theme} />;
}
