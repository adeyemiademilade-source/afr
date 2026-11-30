<?php

namespace App\Support;

use App\Models\Client;
use App\Models\Engagement;
use App\Models\PaymentChargeSetting;
use App\Models\ServiceOrder;
use App\Notifications\ClientInvoiceNotification;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

/**
 * Emails a client an invoice for the unpaid standalone orders an admin has
 * added to their account. One email can cover several orders.
 *
 * The invoice reference and send time are stamped on each order's `details`
 * (invoice.reference / invoice.sent_at / invoice.sent_by) so the admin page
 * can show "invoice sent" and a later resend is visible. Written with
 * saveQuietly(): that stamp is bookkeeping, not an order change anyone
 * should be notified about.
 */
class ClientInvoicing
{
    /**
     * Standalone orders that can still be invoiced: priced, unpaid, open.
     */
    public static function invoiceable(Client $client): Collection
    {
        return $client->serviceOrders()
            ->whereNull('engagement_id')
            ->whereNotNull('amount')
            ->where('paid', false)
            ->whereNull('refunded_at')
            ->whereNotIn('status', ['cancelled', 'completed'])
            ->with('service:id,name')
            ->orderBy('id')
            ->get();
    }

    /**
     * Bundles (cases holding several services, paid with one payment) that
     * still have something to pay: every live service is priced and at
     * least one is unpaid.
     */
    public static function invoiceableBundles(Client $client): Collection
    {
        return $client->engagements()
            ->with(['serviceOrders.service:id,name'])
            ->orderBy('id')
            ->get()
            ->filter(fn (Engagement $e) => OrderBilling::blockReason($e) === null)
            ->values();
    }

    /**
     * Invoice orders and/or bundles in one email. Each bundle is itemised by
     * its services but billed (VAT, paid so far, due) as one unit.
     *
     * @param  Collection<int, ServiceOrder>  $orders
     * @param  Collection<int, Engagement>  $bundles
     * @return string|null the invoice reference, or null when there was nothing left to pay
     */
    public static function send(Client $client, Collection $orders, int $sentBy, ?string $note = null, ?Collection $bundles = null): ?string
    {
        $settings = PaymentChargeSetting::current();
        $bundles ??= collect();

        // [{ billing, items: [{reference,name,amount}], orders: ServiceOrder[] }]
        $units = collect();

        foreach ($orders as $order) {
            $units->push([
                'bundle' => false,
                'title' => $order->service?->name ?? 'Service',
                'reference' => $order->reference,
                'billing' => OrderBilling::summary($order, $settings),
                'items' => [[
                    'reference' => $order->reference,
                    'name' => $order->service?->name ?? 'Service',
                    'amount' => (float) $order->amount,
                ]],
                'orders' => collect([$order]),
            ]);
        }

        foreach ($bundles as $bundle) {
            $live = $bundle->serviceOrders->where('status', '!=', 'cancelled')->values();
            $bundle->loadMissing('package:id,name');

            $units->push([
                'bundle' => true,
                'title' => $bundle->package?->name ?? 'Service bundle',
                'reference' => $bundle->reference,
                'billing' => OrderBilling::summary($bundle, $settings),
                'items' => $live->map(fn (ServiceOrder $o) => [
                    'reference' => $o->reference,
                    'name' => $o->service?->name ?? 'Service',
                    'amount' => (float) $o->amount,
                ])->all(),
                'orders' => $live,
            ]);
        }

        $units = $units->filter(fn (array $u) => $u['billing']['remaining'] > 0)->values();

        if ($units->isEmpty()) {
            return null;
        }

        $reference = 'INV-'.now()->format('ymd').'-'.strtoupper(Str::random(4));

        $lines = $units->flatMap(fn (array $u) => collect($u['items'])->map(fn (array $i) => [
            'reference' => $i['reference'],
            'name' => $i['name'],
            'amount' => $i['amount'],
            'vat' => 0.0,
            'total' => $i['amount'],
        ]))->all();

        $totals = [
            'subtotal' => round($units->sum(fn ($u) => $u['billing']['subtotal']), 2),
            'vat' => round($units->sum(fn ($u) => $u['billing']['vat']), 2),
            'total' => round($units->sum(fn ($u) => $u['billing']['due']), 2),
            'paid' => round($units->sum(fn ($u) => $u['billing']['paid']), 2),
            'due' => round($units->sum(fn ($u) => $u['billing']['remaining']), 2),
        ];

        // Each order / bundle as its own block: a bundle lists every service
        // under it with the price of each, then its own subtotal, VAT and total.
        $groups = $units->map(fn (array $u) => [
            'bundle' => $u['bundle'],
            'title' => $u['title'],
            'reference' => $u['reference'],
            'items' => $u['items'],
            'subtotal' => $u['billing']['subtotal'],
            'vat' => $u['billing']['vat'],
            'total' => $u['billing']['due'],
            'paid' => $u['billing']['paid'],
            'due' => $u['billing']['remaining'],
        ])->all();

        $notification = new ClientInvoiceNotification($reference, $lines, $totals, $note, $groups);

        if ($client->user) {
            $client->user->notify($notification);
        } else {
            Notification::route('mail', [$client->email => $client->name])->notify($notification);
        }

        foreach ($units as $u) {
            foreach ($u['orders'] as $order) {
                $details = $order->details ?? [];

                // Every reference ever emailed for this order stays valid, so an
                // older email's link still opens its invoice after a resend.
                $refs = array_values(array_unique([...($details['invoice_refs'] ?? []), $reference]));

                $order->forceFill(['details' => array_merge($details, [
                    'invoice' => [
                        'reference' => $reference,
                        'sent_at' => now()->toIso8601String(),
                        'sent_by' => $sentBy,
                    ],
                    'invoice_refs' => $refs,
                ])])->saveQuietly();
            }
        }

        return $reference;
    }
}
