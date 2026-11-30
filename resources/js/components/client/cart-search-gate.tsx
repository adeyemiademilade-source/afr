import { useCheckoutCopy } from '@/lib/use-checkout-copy';
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Pencil, ShoppingCart, X } from "lucide-react";
import DomainSearchField, { DomainSearchResult } from "@/components/client/domain-search-field";
import CacNameSearchField, { CacNameSearchResult } from "@/components/client/cac-name-search-field";
import { formatNaira } from "@/lib/package-display";

/**
 * Collects the business-name and/or domain check an item needs BEFORE it
 * can go into the cart.
 *
 * Any service or package that needs a CAC business-name check
 * (name_search_entity_type) or a domain-availability check
 * (needs_domain_search) must carry that check into the cart — the cart
 * endpoints refuse it otherwise (CartSessionController) and checkout
 * re-verifies it (CartController::checkout()). That way name and domain
 * are settled before payment and the post-payment intake never asks for
 * them again. Used by the portal's Browse Services page and the public
 * service / package pages, so every way of adding to the cart goes through
 * the same step.
 *
 * "I already have one" is offered where allowed (never for the standalone
 * domain-registration service — you can't register a domain you own); it is
 * recorded without a search id and an advisor confirms it manually.
 */

export const DOMAIN_ONLY_SLUG = "domain-name-registration";

export interface CartCheck {
    name: string;
    search_id: number | null;
    own: boolean;
    price?: number | null;
}

export interface CartChecks {
    domain?: CartCheck | null;
    name?: CartCheck | null;
}

export interface SearchRequirements {
    domain: boolean;
    /** CAC entity type to check the name against, or null when no name check is needed. */
    nameEntityType: string | null;
    ownAllowed: boolean;
}

interface SearchableItem {
    slug?: string | null;
    needs_domain_search?: boolean | null;
    name_search_entity_type?: string | null;
}

export function serviceSearchRequirements(service: SearchableItem): SearchRequirements {
    const isDomainOnly = service.slug === DOMAIN_ONLY_SLUG;
    return {
        domain: isDomainOnly || Boolean(service.needs_domain_search),
        nameEntityType: service.name_search_entity_type ?? null,
        ownAllowed: !isDomainOnly,
    };
}

export function packageSearchRequirements(pkg: SearchableItem): SearchRequirements {
    return {
        domain: Boolean(pkg.needs_domain_search),
        nameEntityType: pkg.name_search_entity_type ?? null,
        ownAllowed: true,
    };
}

export function requiresSearch(r: SearchRequirements): boolean {
    return r.domain || r.nameEntityType !== null;
}

/** True when `checks` already satisfies every check `r` requires. */
export function checksSatisfy(r: SearchRequirements, checks: CartChecks): boolean {
    return (!r.domain || Boolean(checks.domain?.name)) && (r.nameEntityType === null || Boolean(checks.name?.name));
}

const DEFAULT_COPY = {
    heading: "Before you add this to your cart",
    ariaPrefix: "Before you add",
    needsWord: "needs",
    needsNameAndDomain: "a business name and a domain",
    needsDomain: "a domain name",
    needsName: "a business name",
    intro: "We check availability now, so it's settled before you pay and we won't ask again afterwards.",
    closeLabel: "Close",
    nameHeading: "Business name",
    domainHeading: "Domain name",
    checkAvailabilityLabel: "Check availability",
    ownNameLabel: "I already have a name",
    ownNamePlaceholder: "Your registered or reserved business name",
    ownNameNote: "Our team will confirm this name once your case is picked up.",
    ownDomainLabel: "I already own a domain",
    ownDomainPlaceholder: "yourbusiness.com.ng",
    ownDomainNote: "Our team will confirm access to this domain once your case is picked up.",
    changeLabel: "Change",
    keepLabel: "Keep",
    cancelLabel: "Cancel",
};

const DOMAIN_PATTERN = /^[a-z0-9-]+(\.[a-z]{2,})+$/i;

function Segmented({
    value,
    onChange,
    options,
}: {
    value: string;
    onChange: (v: string) => void;
    options: { value: string; label: string }[];
}) {
    return (
        <div className="mb-2.5 inline-flex rounded-lg bg-[#0A1F1C]/5 p-0.5">
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    onClick={() => onChange(o.value)}
                    className={`rounded-md px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                        value === o.value ? "bg-white text-[#373461] shadow-sm" : "text-[#0A1F1C]/55 hover:text-[#0A1F1C]"
                    }`}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

export default function CartSearchGate({
    title,
    requirements,
    initial,
    confirmLabel = "Add to cart",
    onConfirm,
    onClose,
}: {
    title: string;
    requirements: SearchRequirements;
    /** Checks already in hand (e.g. a domain handed over from the homepage search). */
    initial?: CartChecks;
    confirmLabel?: string;
    onConfirm: (checks: CartChecks) => void;
    onClose: () => void;
}) {
    const { domain: needsDomain, nameEntityType, ownAllowed } = requirements;
    const copy = useCheckoutCopy('cart_gate', DEFAULT_COPY);

    // --- business name ---
    const [nameMode, setNameMode] = useState<"search" | "own">(initial?.name?.own ? "own" : "search");
    const [nameResult, setNameResult] = useState<CartCheck | null>(initial?.name && !initial.name.own ? initial.name : null);
    const [ownName, setOwnName] = useState(initial?.name?.own ? initial.name.name : "");

    // --- domain ---
    const [domainMode, setDomainMode] = useState<"search" | "own">(initial?.domain?.own ? "own" : "search");
    const [domainResult, setDomainResult] = useState<CartCheck | null>(initial?.domain && !initial.domain.own ? initial.domain : null);
    const [changingDomain, setChangingDomain] = useState(!(initial?.domain && !initial.domain.own));
    const [ownDomain, setOwnDomain] = useState(initial?.domain?.own ? initial.domain.name : "");

    function onNameChecked(result: CacNameSearchResult | null) {
        setNameResult(result?.available ? { name: result.name, search_id: result.id, own: false } : null);
    }

    function onDomainChecked(result: DomainSearchResult | null) {
        if (result?.available) {
            const price = result.price !== null && result.price !== undefined ? Number(result.price) : null;
            setDomainResult({ name: result.domain, search_id: result.id, own: false, price: Number.isFinite(price) ? price : null });
            setChangingDomain(false);
        } else {
            setDomainResult(null);
        }
    }

    const nameFinal: CartCheck | null = useMemo(() => {
        if (nameEntityType === null) return null;
        if (nameMode === "own") {
            const v = ownName.trim().replace(/\s+/g, " ");
            return v.length >= 3 ? { name: v, search_id: null, own: true } : null;
        }
        return nameResult;
    }, [nameEntityType, nameMode, ownName, nameResult]);

    const domainFinal: CartCheck | null = useMemo(() => {
        if (!needsDomain) return null;
        if (domainMode === "own") {
            const v = ownDomain.trim().toLowerCase();
            return DOMAIN_PATTERN.test(v) ? { name: v, search_id: null, own: true } : null;
        }
        return domainResult;
    }, [needsDomain, domainMode, ownDomain, domainResult]);

    const ready = (!needsDomain || domainFinal !== null) && (nameEntityType === null || nameFinal !== null);

    function confirm() {
        if (!ready) return;
        onConfirm({
            ...(needsDomain && domainFinal ? { domain: domainFinal } : {}),
            ...(nameEntityType !== null && nameFinal ? { name: nameFinal } : {}),
        });
    }

    if (typeof document === "undefined") return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0A1F1C]/55 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`${copy.ariaPrefix} ${title}`}
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 className="text-[17px] font-semibold text-[#0A1F1C]">{copy.heading}</h2>
                        <p className="mt-1 text-[13px] leading-relaxed text-[#0A1F1C]/55">
                            {title} {copy.needsWord} {needsDomain && nameEntityType !== null ? copy.needsNameAndDomain : needsDomain ? copy.needsDomain : copy.needsName}.{" "}
                            {copy.intro}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={copy.closeLabel}
                        className="shrink-0 rounded-full p-1.5 text-[#0A1F1C]/40 hover:bg-[#0A1F1C]/5 hover:text-[#0A1F1C]"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="mt-5 space-y-6">
                    {nameEntityType !== null && (
                        <section>
                            <h3 className="mb-2 text-[12px] font-bold uppercase tracking-wide text-[#0A1F1C]/45">{copy.nameHeading}</h3>
                            {ownAllowed && (
                                <Segmented
                                    value={nameMode}
                                    onChange={(v) => setNameMode(v as "search" | "own")}
                                    options={[
                                        { value: "search", label: copy.checkAvailabilityLabel },
                                        { value: "own", label: copy.ownNameLabel },
                                    ]}
                                />
                            )}
                            {nameMode === "search" ? (
                                <CacNameSearchField entityType={nameEntityType} resetKey="cart-gate-name" onChange={onNameChecked} />
                            ) : (
                                <div>
                                    <input
                                        type="text"
                                        value={ownName}
                                        onChange={(e) => setOwnName(e.target.value)}
                                        placeholder={copy.ownNamePlaceholder}
                                        className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2.5 text-[13.5px] outline-none focus:border-[#373461]"
                                    />
                                    <p className="mt-1.5 text-[12px] text-[#0A1F1C]/45">{copy.ownNameNote}</p>
                                </div>
                            )}
                        </section>
                    )}

                    {needsDomain && (
                        <section>
                            <h3 className="mb-2 text-[12px] font-bold uppercase tracking-wide text-[#0A1F1C]/45">{copy.domainHeading}</h3>
                            {ownAllowed && (
                                <Segmented
                                    value={domainMode}
                                    onChange={(v) => setDomainMode(v as "search" | "own")}
                                    options={[
                                        { value: "search", label: copy.checkAvailabilityLabel },
                                        { value: "own", label: copy.ownDomainLabel },
                                    ]}
                                />
                            )}
                            {domainMode === "search" ? (
                                domainResult && !changingDomain ? (
                                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0A1F1C]/10 px-3.5 py-2.5">
                                        <span className="flex min-w-0 items-center gap-1.5 break-all text-[14px] font-semibold text-[#0A1F1C]">
                                            <CheckCircle2 size={15} className="shrink-0 text-[#2F7A4D]" />
                                            <span>{domainResult.name}</span>
                                            {domainResult.price != null && (
                                                <span className="ml-1 text-[12.5px] font-medium text-[#0A1F1C]/50">{formatNaira(domainResult.price)}</span>
                                            )}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setChangingDomain(true)}
                                            className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#373461] hover:underline"
                                        >
                                            <Pencil size={13} className="shrink-0" aria-hidden="true" />
                                            {copy.changeLabel}
                                        </button>
                                    </div>
                                ) : (
                                    <div>
                                        <DomainSearchField resetKey="cart-gate-domain" onChange={onDomainChecked} theme="light" />
                                        {domainResult && (
                                            <button
                                                type="button"
                                                onClick={() => setChangingDomain(false)}
                                                className="mt-2 text-[12.5px] font-semibold text-[#0A1F1C]/55 hover:underline"
                                            >
                                                {copy.keepLabel} {domainResult.name}
                                            </button>
                                        )}
                                    </div>
                                )
                            ) : (
                                <div>
                                    <input
                                        type="text"
                                        value={ownDomain}
                                        onChange={(e) => setOwnDomain(e.target.value)}
                                        placeholder={copy.ownDomainPlaceholder}
                                        className="w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2.5 text-[13.5px] outline-none focus:border-[#373461]"
                                    />
                                    <p className="mt-1.5 text-[12px] text-[#0A1F1C]/45">{copy.ownDomainNote}</p>
                                </div>
                            )}
                        </section>
                    )}
                </div>

                <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#0A1F1C]/15 px-4 py-2.5 text-[13.5px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/5"
                    >
                        <X size={15} className="shrink-0" aria-hidden="true" />
                        {copy.cancelLabel}
                    </button>
                    <button
                        type="button"
                        disabled={!ready}
                        onClick={confirm}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#373461] px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#2b2850] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                        <ShoppingCart size={15} /> {confirmLabel}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
