import { useCheckoutCopy } from '@/lib/use-checkout-copy';
import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Search, XCircle } from 'lucide-react';
import { checkBusinessNameAvailability, BusinessNameCheckError } from '@/lib/checkBusinessName';

export type CacNameSearchResult = {
    id: number;
    name: string;
    entity_type: string;
    available: boolean | null;
    similar?: string[] | null;
};

type Props = {
    /** Which CAC entity type to check against — see CacNameSearchController::ENTITY_TYPES. */
    entityType: string;
    /**
     * Changing this remounts the field's internal state — same pattern as
     * DomainSearchField's resetKey.
     */
    resetKey?: string | number;
    /** Fired with the successful search result, or null when cleared/reset. */
    onChange?: (result: CacNameSearchResult | null) => void;
};

const DEFAULT_COPY = {
    placeholder: 'Your proposed business name',
    checkLabel: 'Check',
    tooShortError: 'Enter at least 3 characters.',
    genericError: 'Something went wrong checking that name. Please try again.',
    availableText: 'appears to be available',
    takenText: 'is already registered',
};

function CacNameSearchFieldInner({
    entityType,
    onChange,
}: {
    entityType: string;
    onChange: (result: CacNameSearchResult | null) => void;
}) {
    const copy = useCheckoutCopy('name_search', DEFAULT_COPY);
    const [name, setName] = useState('');
    const [checking, setChecking] = useState(false);
    const [result, setResult] = useState<CacNameSearchResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        const trimmed = name.trim();
        if (trimmed.length < 3) {
            setError(copy.tooShortError);
            setResult(null);
            onChange(null);
            return;
        }

        setChecking(true);
        setError(null);

        try {
            const data = await checkBusinessNameAvailability(trimmed, { entityType, context: 'checkout' });

            const next: CacNameSearchResult = {
                id: data.id,
                name: data.name,
                entity_type: data.entity_type,
                available: data.available,
                similar: data.similar,
            };
            setResult(next);
            onChange(next);
        } catch (err) {
            setError(err instanceof BusinessNameCheckError ? err.message : copy.genericError);
            setResult(null);
            onChange(null);
        } finally {
            setChecking(false);
        }
    };

    return (
        <div>
            <form onSubmit={submit} className="flex gap-2">
                <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                        setName(e.target.value);
                        if (result) {
                            setResult(null);
                            onChange(null);
                        }
                    }}
                    placeholder={copy.placeholder}
                    disabled={checking}
                    className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2.5 text-[13.5px] outline-none focus:border-[#373461] disabled:opacity-60"
                />
                <button
                    type="submit"
                    disabled={checking || !name.trim()}
                    className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#373461] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#2b285099] disabled:opacity-50"
                >
                    {checking ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                    <span>{copy.checkLabel}</span>
                </button>
            </form>

            {error && <p className="mt-2 text-[12px] text-[#B3401F]">{error}</p>}

            {result && !error && (
                <div className="mt-2 flex items-center gap-1.5 text-[12.5px]">
                    {result.available ? (
                        <>
                            <CheckCircle2 size={14} className="shrink-0 text-[#373461]" />
                            <span className="text-[#0A1F1C]/70">
                                <span className="font-medium text-[#0A1F1C]">{result.name}</span> {copy.availableText}
                            </span>
                        </>
                    ) : (
                        <>
                            <XCircle size={14} className="shrink-0 text-[#B3401F]" />
                            <span className="text-[#0A1F1C]/60">
                                <span className="font-medium text-[#0A1F1C]">{result.name}</span> {copy.takenText}
                            </span>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

export default function CacNameSearchField({ entityType, resetKey, onChange = () => {} }: Props) {
    const [key, setKey] = useState(resetKey);

    useEffect(() => {
        setKey(resetKey);
    }, [resetKey]);

    return <CacNameSearchFieldInner key={`${entityType}-${String(key)}`} entityType={entityType} onChange={onChange} />;
}
