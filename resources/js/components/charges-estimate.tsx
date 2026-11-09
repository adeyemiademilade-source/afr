import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { formatMoney } from '@/lib/currency';

type ChargePolicy = { vat_rate?: number; vat_label?: string; pass_gateway_fee?: boolean };
type Breakdown = { subtotal: number; vat_rate: number; vat: number; fee: number; total: number; fee_passed: boolean };
type Charges = { card: Breakdown; transfer: Breakdown };

/**
 * Cart SUMMARY only: under the subtotal, adds VAT, the card processing fee (when
 * the business passes it on) and the total. Item prices elsewhere stay as listed.
 * The figures come from the server (App\Support\PaymentCharges via
 * /cart/charges) so the fee gross-up lives in one place; they are display only —
 * the amount charged is recomputed from the real order at payment.
 */
export default function ChargesEstimate({ subtotal, className = '' }: { subtotal: number; className?: string }) {
    const { chargePolicy } = usePage<{ chargePolicy?: ChargePolicy }>().props;
    const active = Number(chargePolicy?.vat_rate ?? 0) > 0 || Boolean(chargePolicy?.pass_gateway_fee);
    const [charges, setCharges] = useState<Charges | null>(null);

    useEffect(() => {
        if (!active || subtotal <= 0) {
            setCharges(null);
            return;
        }

        const controller = new AbortController();

        fetch(`/cart/charges?subtotal=${encodeURIComponent(subtotal)}`, {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => (response.ok ? response.json() : null))
            .then((data) => setCharges(data))
            .catch(() => {});

        return () => controller.abort();
    }, [active, subtotal]);

    if (!active || subtotal <= 0 || !charges) {
        return null;
    }

    const { card, transfer } = charges;

    return (
        <div className={`space-y-1.5 text-[14px] text-[#0A1F1C]/75 ${className}`}>
            {card.vat > 0 && (
                <div className="flex items-center justify-between gap-3">
                    <span>
                        {chargePolicy?.vat_label || 'VAT'} ({card.vat_rate}%)
                    </span>
                    <span className="font-semibold">{formatMoney(card.vat)}</span>
                </div>
            )}
            {card.fee > 0 && (
                <div className="flex items-center justify-between gap-3">
                    <span>Card processing fee</span>
                    <span className="font-semibold">{formatMoney(card.fee)}</span>
                </div>
            )}
            <div className="flex items-center justify-between gap-3 border-t border-[#0A1F1C]/10 pt-2 text-[15px] font-bold text-[#0A1F1C]">
                <span>Total{card.fee > 0 ? ' by card' : ''}</span>
                <span>{formatMoney(card.total)}</span>
            </div>
            {card.fee > 0 && transfer.total < card.total && (
                <p className="text-[12px] leading-relaxed text-[#0A1F1C]/50">
                    Paying by bank transfer: {formatMoney(transfer.total)} — no processing fee.
                </p>
            )}
        </div>
    );
}
