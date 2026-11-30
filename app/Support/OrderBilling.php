<?php

namespace App\Support;

use App\Models\Engagement;
use App\Models\PaymentChargeSetting;
use App\Models\ServiceOrder;
use Illuminate\Database\Eloquent\Model;

/**
 * What a standalone service order costs the client and how much of it has
 * been paid — the numbers the admin "record payment" and "send invoice"
 * actions work from, so the page, the payment and the invoice email can
 * never disagree.
 *
 * `due` is the order price plus VAT as charged for a bank transfer or cash
 * (no card gateway fee; see PaymentCharges). `paid` only counts successful
 * payments that went towards the order (full / deposit / balance) — a
 * refunded payment is no longer 'success' so it drops out by itself.
 */
class OrderBilling
{
    /** Payment types that count towards what the client has paid. */
    public const COUNTED_TYPES = ['full', 'deposit', 'balance'];

    /**
     * @return array{subtotal: float, vat_rate: float, vat: float, due: float, paid: float, paid_vat: float, remaining: float}
     */
    public static function summary(Model $order, ?PaymentChargeSetting $settings = null): array
    {
        $charges = PaymentCharges::forTransfer(self::price($order), $settings);

        $payments = $order->payments()
            ->where('status', 'success')
            ->whereIn('type', self::COUNTED_TYPES)
            ->get(['amount', 'vat_amount']);

        $paid = round((float) $payments->sum('amount'), 2);

        return [
            'subtotal' => $charges['subtotal'],
            'vat_rate' => $charges['vat_rate'],
            'vat' => $charges['vat'],
            'due' => $charges['total'],
            'paid' => $paid,
            'paid_vat' => round((float) $payments->sum('vat_amount'), 2),
            'remaining' => max(0.0, round($charges['total'] - $paid, 2)),
        ];
    }

    /**
     * What the thing costs before VAT. A bundle (Engagement) is the sum of
     * its live service orders — cancelled ones aren't charged.
     */
    public static function price(Model $payable): float
    {
        if ($payable instanceof Engagement) {
            return round((float) $payable->serviceOrders()->where('status', '!=', 'cancelled')->sum('amount'), 2);
        }

        return (float) $payable->amount;
    }

    /**
     * Why a bundle can't be edited right now, or null when it can. Prices
     * and services stay adjustable after payment (extra services, a price
     * rise → the client simply owes a balance); the only thing that stops an
     * edit is a payment still awaiting confirmation, because that payment's
     * amount was worked out from the old total.
     */
    public static function editBlockReason(Engagement $bundle): ?string
    {
        if ($bundle->payments()->where('status', 'pending')->exists()) {
            return 'A payment is awaiting confirmation — confirm or fail it under Payments first, then edit the bundle.';
        }

        return null;
    }

    /**
     * Why a payment can't be recorded against this order right now, or null
     * when it can. Shown next to the disabled button and re-checked by the
     * server, so the UI never offers what the endpoint would refuse.
     */
    public static function blockReason(Model $order): ?string
    {
        if ($order instanceof Engagement) {
            $live = $order->serviceOrders()->where('status', '!=', 'cancelled')->get();

            if ($live->isEmpty()) {
                return 'Every service in this bundle is cancelled.';
            }

            if ($live->contains(fn (ServiceOrder $o) => $o->amount === null)) {
                return 'A service in this bundle has no price yet — set its amount first.';
            }

            // Every order is flagged paid once a payment settles the bundle, but
            // the bundle can still owe a balance after an admin adds a service
            // or raises a price — so "fully paid" means nothing left to pay.
            if ($live->every(fn (ServiceOrder $o) => (bool) $o->paid) && self::summary($order)['remaining'] <= 0) {
                return 'This bundle is already fully paid.';
            }
        } else {
            if ($order->status === 'cancelled') {
                return $order->refunded_at !== null
                    ? 'This order was refunded and closed.'
                    : 'This order is cancelled.';
            }

            if ($order->amount === null) {
                return 'This order has no price yet — set its amount first.';
            }

            if ($order->paid) {
                return 'This order is already fully paid.';
            }
        }

        if ($order->payments()->where('status', 'pending')->exists()) {
            return 'A payment is awaiting confirmation — confirm or fail it under Payments first.';
        }

        return null;
    }
}
