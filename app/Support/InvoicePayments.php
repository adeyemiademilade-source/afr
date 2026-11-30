<?php

namespace App\Support;

use App\Models\Client;
use App\Models\Engagement;
use App\Models\PaymentChargeSetting;
use App\Models\ServiceOrder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

/**
 * What a client sees, and may pay, on an invoice page (/portal/invoices/INV-…).
 *
 * An invoice an admin emails (ClientInvoicing) is stamped on the orders it
 * covers, so it is rebuilt from them here: each standalone order, and each
 * bundle (one case, paid as one), is a "unit" with its own balance. A unit's
 * balance is what is still owed AFTER anything already paid — so a bundle an
 * admin later added a service to simply shows the extra as a balance, and the
 * client can pay it online or by transfer like any first payment.
 *
 * The amounts here are the single source for the page AND the two pay
 * endpoints, so what the client is shown is exactly what they are charged.
 */
class InvoicePayments
{
    /**
     * @return array{payables: Collection<int, Model>, issued_at: ?string}
     */
    public static function lookup(Client $client, string $reference): array
    {
        $orders = ServiceOrder::query()
            ->where('client_id', $client->id)
            ->where(fn ($q) => $q
                ->where('details->invoice->reference', $reference)
                ->orWhereJsonContains('details->invoice_refs', $reference))
            ->with(['service:id,name', 'engagement'])
            ->orderBy('id')
            ->get();

        $payables = collect();

        foreach ($orders as $order) {
            if ($order->engagement_id) {
                if ($order->engagement) {
                    $payables->put('engagement-'.$order->engagement_id, $order->engagement);
                }
            } else {
                $payables->put('service-order-'.$order->id, $order);
            }
        }

        $issuedAt = $orders->map(fn (ServiceOrder $o) => $o->details['invoice']['sent_at'] ?? null)->filter()->sort()->first();

        return ['payables' => $payables->values(), 'issued_at' => $issuedAt];
    }

    /** The payable on this invoice matching a posted type/id, or null. */
    public static function find(Collection $payables, string $type, int $id): ?Model
    {
        $class = $type === 'engagement' ? Engagement::class : ServiceOrder::class;

        return $payables->first(fn (Model $p) => $p instanceof $class && (int) $p->id === $id);
    }

    /**
     * One unit of the invoice with its price breakdown, what is still owed,
     * and what the client may do about it.
     *
     * @return array<string, mixed>
     */
    public static function describe(Model $payable): array
    {
        $settings = PaymentChargeSetting::current();
        $isBundle = $payable instanceof Engagement;

        $items = $isBundle
            ? $payable->serviceOrders()->with('service:id,name')->where('status', '!=', 'cancelled')->orderBy('id')->get()
            : collect([$payable->loadMissing('service:id,name')]);

        $awaitingQuote = $items->contains(fn (ServiceOrder $o) => $o->amount === null);
        $cancelled = $isBundle ? $items->isEmpty() : $payable->status === 'cancelled';
        $billing = ($awaitingQuote || $cancelled) ? null : OrderBilling::summary($payable, $settings);

        $payments = $payable->payments()->latest('id')->get();
        $pendingTransfer = $payments->first(fn ($p) => $p->status === 'pending' && $p->provider !== 'paystack');
        $pendingCard = $payments->first(fn ($p) => $p->status === 'pending' && $p->provider === 'paystack');

        $state = match (true) {
            $cancelled => 'cancelled',
            $awaitingQuote => 'awaiting_quote',
            $billing['remaining'] <= 0 => 'paid',
            $pendingTransfer !== null => 'awaiting_confirmation',
            $pendingCard !== null => 'processing',
            default => 'payable',
        };

        $charges = null;
        $subtotalLeft = 0.0;

        if ($billing !== null && $billing['remaining'] > 0) {
            // VAT not yet carried by an earlier payment; the rest of what is
            // owed is price. For an unpaid unit this is just its price + VAT.
            $vatLeft = max(0.0, round($billing['vat'] - $billing['paid_vat'], 2));
            $subtotalLeft = max(0.0, round($billing['remaining'] - $vatLeft, 2));

            $charges = [
                'card' => PaymentCharges::forCard($subtotalLeft, $settings),
                // A transfer has no gateway fee: exactly what is owed.
                'transfer' => [
                    'subtotal' => $subtotalLeft,
                    'vat_rate' => $billing['vat_rate'],
                    'vat' => $vatLeft,
                    'fee' => 0.0,
                    'total' => $billing['remaining'],
                    'fee_passed' => false,
                ],
            ];
        }

        return [
            'kind' => $isBundle ? 'bundle' : 'order',
            'type' => $isBundle ? 'engagement' : 'service-order',
            'id' => $payable->id,
            'reference' => $payable->reference,
            'title' => $isBundle ? ($payable->package?->name ?? 'Service bundle') : ($items->first()?->service?->name ?? 'Service'),
            'items' => $items->map(fn (ServiceOrder $o) => [
                'reference' => $o->reference,
                'name' => $o->service?->name ?? 'Service',
                'amount' => $o->amount === null ? null : (float) $o->amount,
            ])->values()->all(),
            'billing' => $billing === null ? null : [
                'subtotal' => $billing['subtotal'],
                'vat_rate' => $billing['vat_rate'],
                'vat' => $billing['vat'],
                'total' => $billing['due'],
                'paid' => $billing['paid'],
                'balance' => $billing['remaining'],
            ],
            'state' => $state,
            'can_pay' => in_array($state, ['payable', 'processing'], true),
            'last_failed' => $state === 'payable' && $payments->first()?->status === 'failed',
            'charges' => $charges,
            'payments' => $payments->map(fn ($p) => ClientOrderPayload::payment($p))->all(),
            // 'full' for a first payment; 'balance' once something was already paid.
            'payment_type' => ($billing['paid'] ?? 0) > 0 ? 'balance' : 'full',
            // What the card charge is worked out from (PaymentCharges::forCard).
            'pay_subtotal' => $subtotalLeft,
        ];
    }

    /** Why a unit can't be paid right now, for the error shown to the client. */
    public static function refusal(array $unit): ?string
    {
        return match ($unit['state']) {
            'paid' => 'This is already paid in full.',
            'cancelled' => 'This was cancelled, so there is nothing to pay.',
            'awaiting_quote' => 'This is still awaiting a quote — you can pay once the price is confirmed.',
            'awaiting_confirmation' => 'A bank transfer for this is already awaiting confirmation.',
            default => null,
        };
    }
}
