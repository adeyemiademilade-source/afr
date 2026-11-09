<?php

namespace App\Support;

use App\Models\PaymentChargeSetting;

/**
 * Turns an order's price into what the customer is actually asked to pay:
 *
 *   price (subtotal)
 *   + VAT          — subtotal x the VAT % set by staff (0 while VAT is off)
 *   + gateway fee  — card payments only, and only when staff chose to pass
 *                    Paystack's processing fee on to the customer
 *   = total
 *
 * GATEWAY FEE — Paystack charges its fee on the total transacted, including
 * any fee marked up onto the price ("we'll also charge our processing fees on
 * the additional amount passed to your customer"). So passing the fee on
 * means solving for the total T whose own fee leaves the business exactly
 * price + VAT:   T - fee(T) = price + VAT,
 *   fee(T) = min(cap, percent x T + (T >= waiver ? flat : 0)).
 * Paystack's local-card policy is 1.5% + ₦100, the ₦100 waived under ₦2,500,
 * capped at ₦2,000; those are the defaults in the settings and staff can
 * change them if Paystack's pricing changes.
 *
 * Bank transfers carry no gateway fee, only VAT.
 */
class PaymentCharges
{
    /**
     * @return array{subtotal: float, vat_rate: float, vat: float, fee: float, total: float, fee_passed: bool}
     */
    public static function forCard(float|int|string $subtotal, ?PaymentChargeSetting $settings = null): array
    {
        return self::compute((float) $subtotal, true, $settings ?? PaymentChargeSetting::current());
    }

    /** @return array{subtotal: float, vat_rate: float, vat: float, fee: float, total: float, fee_passed: bool} */
    public static function forTransfer(float|int|string $subtotal, ?PaymentChargeSetting $settings = null): array
    {
        return self::compute((float) $subtotal, false, $settings ?? PaymentChargeSetting::current());
    }

    private static function compute(float $subtotal, bool $card, PaymentChargeSetting $s): array
    {
        $subtotal = round(max(0.0, $subtotal), 2);
        $rate = $s->effectiveVatRate();
        $vat = round($subtotal * $rate / 100, 2);
        $net = round($subtotal + $vat, 2);

        $passFee = $card && $s->pass_gateway_fee && $net > 0;
        $total = $passFee ? self::grossUp($net, $s) : $net;

        return [
            'subtotal' => $subtotal,
            'vat_rate' => $rate,
            'vat' => $vat,
            'fee' => round($total - $net, 2),
            'total' => $total,
            'fee_passed' => $passFee,
        ];
    }

    /** The smallest total whose gateway fee still leaves $net after Paystack takes it. */
    private static function grossUp(float $net, PaymentChargeSetting $s): float
    {
        $p = max(0.0, (float) $s->fee_percent) / 100;
        $flat = max(0.0, (float) $s->fee_flat);
        $waiver = $s->fee_flat_waived_below !== null ? (float) $s->fee_flat_waived_below : null;
        $cap = $s->fee_cap !== null && (float) $s->fee_cap > 0 ? (float) $s->fee_cap : null;

        $flatApplies = fn (float $t): bool => $waiver === null || $t >= $waiver;

        // 1. Small payment: the flat part is waived.
        if ($waiver !== null) {
            $t = $net / (1 - $p);
            if ($t < $waiver && ($cap === null || $p * $t < $cap)) {
                return self::up($t);
            }
        }

        // 2. Percentage + flat.
        $t = ($net + $flat) / (1 - $p);
        if ($flatApplies($t) && ($cap === null || $p * $t + $flat <= $cap)) {
            return self::up($t);
        }

        // 3. Large payment: the fee is capped.
        if ($cap !== null) {
            return self::up($net + $cap);
        }

        return self::up($t);
    }

    /** Round UP to the kobo so rounding never leaves the business short. */
    private static function up(float $amount): float
    {
        return ceil(round($amount * 100, 6)) / 100;
    }
}
