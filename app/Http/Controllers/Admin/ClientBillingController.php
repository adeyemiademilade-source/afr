<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\Payment;
use App\Models\PaymentChargeSetting;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Support\ClientInvoicing;
use App\Support\OrderBilling;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * The money side of admin client management: put services on a client's
 * account, record the payment when it arrives, and email them an invoice.
 *
 * Everything lands in the same tables the client's own checkout uses —
 * ServiceOrder for what was sold, Payment for each transaction — so an order
 * added here shows up in My Orders, in Admin > Payments, in the accounting
 * ledger and in the client's lifetime value like any other.
 */
class ClientBillingController extends Controller
{
    /**
     * Add one or more services to the client's account as standalone orders
     * (status "awaiting payment"). Each price defaults to the service's list
     * price and can be overridden; a variable-price service needs one typed
     * in. Optionally emails the invoice straight away.
     */
    public function addService(Request $request, Client $client): RedirectResponse
    {
        $validated = $request->validate([
            'lines' => ['required', 'array', 'min:1', 'max:20'],
            'lines.*.service_id' => ['required', 'integer', 'exists:services,id'],
            'lines.*.amount' => ['nullable', 'numeric', 'min:1', 'max:999999999'],
            'advisor_id' => ['nullable', 'integer', 'exists:advisors,id'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'bundle' => ['sometimes', 'boolean'],
            'send_invoice' => ['sometimes', 'boolean'],
        ], [
            'lines.required' => 'Pick at least one service.',
            'lines.*.service_id.required' => 'Pick a service for every row.',
            'lines.*.amount.min' => 'Each price must be at least ₦1.',
        ]);

        if (! empty($validated['advisor_id'])) {
            $blocker = Advisor::findOrFail($validated['advisor_id'])
                ->assignmentBlocker(count($validated['lines']) > 0);

            if ($blocker) {
                throw ValidationException::withMessages(['advisor_id' => $blocker]);
            }
        }

        $services = Service::query()
            ->whereIn('id', collect($validated['lines'])->pluck('service_id'))
            ->get()
            ->keyBy('id');

        // Price every row before anything is written, so a bad row fails the
        // whole request rather than leaving half the services added.
        $priced = [];
        foreach ($validated['lines'] as $i => $line) {
            $service = $services[(int) $line['service_id']];

            if (! $service->is_active) {
                throw ValidationException::withMessages(["lines.{$i}.service_id" => "{$service->name} is not currently offered."]);
            }

            $amount = filled($line['amount'] ?? null) ? (float) $line['amount'] : $service->price;

            if ($amount === null) {
                throw ValidationException::withMessages(["lines.{$i}.amount" => "{$service->name} has no fixed price — enter the amount."]);
            }

            $priced[] = ['service' => $service, 'amount' => round((float) $amount, 2)];
        }

        // Two or more services can be bundled: they become one case holding
        // several orders, so a single payment (and one invoice) covers them
        // all. 'cart' is the source the client's own multi-service checkout
        // uses — it keeps the same "complete your details" step after payment.
        $bundled = $request->boolean('bundle') && count($priced) >= 2;

        [$engagement, $orders] = DB::transaction(function () use ($client, $validated, $priced, $bundled) {
            $engagement = $bundled
                ? Engagement::create([
                    'client_id' => $client->id,
                    'advisor_id' => $validated['advisor_id'] ?? null,
                    'source' => 'cart',
                    'sla_status' => 'on_track',
                    'notes' => $validated['notes'] ?? null,
                ])
                : null;

            $orders = collect($priced)->map(fn (array $row) => ServiceOrder::create([
                'client_id' => $client->id,
                'engagement_id' => $engagement?->id,
                'service_id' => $row['service']->id,
                'advisor_id' => $validated['advisor_id'] ?? null,
                'status' => 'pending_payment',
                'amount' => $row['amount'],
                'paid' => false,
                'notes' => $validated['notes'] ?? null,
                'details' => ['added_by_admin' => Auth::id()],
            ]));

            return [$engagement, $orders];
        });

        $count = $orders->count();
        $message = $engagement
            ? "Bundle {$engagement->reference} created with {$count} services — one payment covers them all."
            : ($count === 1
                ? "Service added ({$orders->first()->reference})."
                : "{$count} services added to {$client->name}.");

        if ($request->boolean('send_invoice')) {
            $reference = $engagement
                ? ClientInvoicing::send($client, collect(), Auth::id(), $validated['notes'] ?? null, collect([$engagement->load('serviceOrders.service')]))
                : ClientInvoicing::send($client, $orders->load('service'), Auth::id(), $validated['notes'] ?? null);
            $message .= $reference ? " Invoice {$reference} emailed to {$client->email}." : '';
        }

        return back()->with('status', $message);
    }

    /**
     * Record money received against one of the client's orders — cash, a
     * bank transfer paid straight to the company, or anything taken outside
     * the website's own checkout.
     *
     *  - full:    the whole VAT-inclusive amount; the order is marked paid and
     *             work starts (pending_payment → in_progress).
     *  - deposit: part payment; money received, order stays unpaid.
     *  - balance: the rest after a deposit; settles the order.
     *
     * The payment is stored with its price / VAT split (so Payments, the
     * ledger and lifetime value net out VAT correctly), who recorded it and
     * when, and the client is emailed the PDF invoice/receipt by
     * PaymentObserver — same as any confirmed payment.
     */
    public function recordPayment(Request $request, Client $client, ServiceOrder $order): RedirectResponse
    {
        return $this->record($request, $client, $order);
    }

    /**
     * Same as recordPayment(), for a bundle: ONE payment that covers every
     * live service in the case. Settling it marks each of those orders paid
     * (Payment::markSuccessful) and the invoice itemises them.
     */
    public function recordBundlePayment(Request $request, Client $client, Engagement $engagement): RedirectResponse
    {
        return $this->record($request, $client, $engagement);
    }

    /**
     * Edit a bundle before it is paid: change the price of any service in it
     * and/or add more services to it. The bundle stays ONE case with one
     * payment, and its invoice lists every service under it with the price
     * of each (see ClientInvoicing). Still editable after payment: extra
     * services or a price rise leave the client a balance to pay; only a
     * payment awaiting confirmation blocks it, and the total can't drop
     * below what has already been paid.
     */
    public function updateBundle(Request $request, Client $client, Engagement $engagement): RedirectResponse
    {
        abort_unless((int) $engagement->client_id === (int) $client->id, 404);

        $validated = $request->validate([
            'orders' => ['nullable', 'array', 'max:50'],
            'orders.*.id' => ['required', 'integer'],
            'orders.*.amount' => ['required', 'numeric', 'min:1', 'max:999999999'],
            'new' => ['nullable', 'array', 'max:20'],
            'new.*.service_id' => ['required', 'integer', 'exists:services,id'],
            'new.*.amount' => ['nullable', 'numeric', 'min:1', 'max:999999999'],
            'note' => ['nullable', 'string', 'max:2000'],
            'send_invoice' => ['sometimes', 'boolean'],
        ], [
            'orders.*.amount.required' => 'Every service needs a price.',
            'orders.*.amount.min' => 'Each price must be at least ₦1.',
            'new.*.service_id.required' => 'Pick a service for every new row.',
            'new.*.amount.min' => 'Each price must be at least ₦1.',
        ]);

        $changes = ['repriced' => 0, 'added' => 0];

        DB::transaction(function () use ($client, $engagement, $validated, &$changes) {
            // Lock the bundle so two admins can't edit / pay it at once.
            $bundle = Engagement::query()->lockForUpdate()->findOrFail($engagement->id);

            if ($reason = OrderBilling::editBlockReason($bundle)) {
                throw ValidationException::withMessages(['bundle' => $reason]);
            }

            // Freeze the itemisation of every receipt already issued, so editing
            // the bundle later can't change what those receipts list.
            $bundle->payments()->where('status', 'success')->get()->each(function (Payment $payment) {
                if (empty($payment->meta['invoice_lines'])) {
                    $payment->forceFill(['meta' => array_merge($payment->meta ?? [], ['invoice_lines' => $payment->invoiceLines()])])->saveQuietly();
                }
            });

            $live = $bundle->serviceOrders()->where('status', '!=', 'cancelled')->get()->keyBy('id');

            foreach (array_values($validated['orders'] ?? []) as $i => $row) {
                $order = $live->get((int) $row['id']);

                if (! $order) {
                    throw ValidationException::withMessages(["orders.{$i}.id" => 'That service is not part of this bundle.']);
                }

                $amount = round((float) $row['amount'], 2);

                if ($order->amount === null || round((float) $order->amount, 2) !== $amount) {
                    $order->forceFill(['amount' => $amount])->save();
                    $changes['repriced']++;
                }
            }

            $taken = $live->pluck('service_id')->map(fn ($id) => (int) $id)->all();

            foreach (array_values($validated['new'] ?? []) as $i => $row) {
                $service = Service::findOrFail((int) $row['service_id']);

                if (! $service->is_active) {
                    throw ValidationException::withMessages(["new.{$i}.service_id" => "{$service->name} is not currently offered."]);
                }

                if (in_array($service->id, $taken, true)) {
                    throw ValidationException::withMessages(["new.{$i}.service_id" => "{$service->name} is already in this bundle."]);
                }

                $amount = filled($row['amount'] ?? null) ? (float) $row['amount'] : $service->price;

                if ($amount === null) {
                    throw ValidationException::withMessages(["new.{$i}.amount" => "{$service->name} has no fixed price — enter the amount."]);
                }

                ServiceOrder::create([
                    'client_id' => $client->id,
                    'engagement_id' => $bundle->id,
                    'service_id' => $service->id,
                    'advisor_id' => $bundle->advisor_id,
                    'status' => 'pending_payment',
                    'amount' => round((float) $amount, 2),
                    'paid' => false,
                    'notes' => $validated['note'] ?? null,
                    'details' => ['added_by_admin' => Auth::id()],
                ]);

                $taken[] = $service->id;
                $changes['added']++;
            }

            // Lowering the total below what the client has already paid would
            // leave an overpayment — that needs a refund, not a price edit.
            $billing = OrderBilling::summary($bundle->fresh());

            if ($billing['paid'] > $billing['due']) {
                throw ValidationException::withMessages(['bundle' => sprintf(
                    'The new total (₦%s) is less than the ₦%s already paid. Keep the total at or above what has been paid, or refund the difference under Payments first.',
                    number_format($billing['due'], 2),
                    number_format($billing['paid'], 2)
                )]);
            }
        });

        $parts = array_filter([
            $changes['repriced'] ? "{$changes['repriced']} price(s) updated" : null,
            $changes['added'] ? "{$changes['added']} service(s) added" : null,
        ]);
        $message = $parts ? "Bundle {$engagement->reference}: ".implode(', ', $parts).'.' : "Bundle {$engagement->reference} was not changed.";

        $billing = OrderBilling::summary($engagement->fresh());

        if ($billing['paid'] > 0 && $billing['remaining'] > 0) {
            $message .= ' Balance due: ₦'.number_format($billing['remaining'], 2).' — record it with Record payment (balance) or email the updated invoice.';
        }

        if ($request->boolean('send_invoice')) {
            $reference = ClientInvoicing::send(
                $client,
                collect(),
                Auth::id(),
                $validated['note'] ?? null,
                collect([$engagement->fresh(['serviceOrders.service', 'package'])])
            );
            $message .= $reference ? " Updated invoice {$reference} emailed to {$client->email}." : '';
        }

        return back()->with('status', $message);
    }

    private function record(Request $request, Client $client, Model $payable): RedirectResponse
    {
        abort_unless((int) $payable->client_id === (int) $client->id, 404);

        $validated = $request->validate([
            'type' => ['required', Rule::in(['full', 'deposit', 'balance'])],
            'amount' => ['nullable', 'numeric', 'min:0.01', 'max:999999999'],
            'provider' => ['required', Rule::in(['bank_transfer', 'other'])],
            'reference' => ['nullable', 'string', 'max:255'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        $payment = DB::transaction(function () use ($payable, $validated) {
            // Lock the row so two admins can't both record "the" payment.
            $order = $payable::query()->lockForUpdate()->findOrFail($payable->id);

            if ($reason = OrderBilling::blockReason($order)) {
                throw ValidationException::withMessages(['payment' => $reason]);
            }

            $settings = PaymentChargeSetting::current();
            $billing = OrderBilling::summary($order, $settings);
            $type = $validated['type'];

            if ($type === 'full' && $billing['paid'] > 0) {
                throw ValidationException::withMessages(['type' => 'Part of this order is already paid — record the rest as a balance payment.']);
            }

            if ($type === 'balance' && $billing['paid'] <= 0) {
                throw ValidationException::withMessages(['type' => 'Nothing has been paid on this order yet — record a full payment or a deposit.']);
            }

            if ($type === 'deposit') {
                $amount = round((float) ($validated['amount'] ?? 0), 2);

                if ($amount <= 0) {
                    throw ValidationException::withMessages(['amount' => 'Enter the amount received.']);
                }

                if ($amount >= $billing['remaining']) {
                    throw ValidationException::withMessages(['amount' => 'A deposit must be less than the amount still due ('.number_format($billing['remaining'], 2).'). Record it as a full or balance payment instead.']);
                }

                // Spread the VAT in proportion to the share of the order paid.
                $vat = round($billing['vat'] * ($amount / $billing['due']), 2);
            } elseif ($type === 'balance') {
                $amount = $billing['remaining'];
                // Whatever VAT earlier payments didn't already carry.
                $vat = max(0.0, round($billing['vat'] - $billing['paid_vat'], 2));
            } else {
                $amount = $billing['due'];
                $vat = $billing['vat'];
            }

            $payment = Payment::create([
                'client_id' => $order->client_id,
                'payable_type' => $order::class,
                'payable_id' => $order->id,
                'amount' => $amount,
                'subtotal' => round($amount - $vat, 2),
                'vat_rate' => $billing['vat_rate'],
                'vat_amount' => $vat,
                'gateway_fee' => 0,
                'type' => $type,
                'provider' => $validated['provider'],
                'status' => 'success',
                'transaction_ref' => 'MANUAL_'.strtoupper(uniqid()),
                'paid_at' => now(),
                'confirmed_by' => Advisor::where('user_id', Auth::id())->value('id'),
                'confirmed_by_user_id' => Auth::id(),
                'confirmed_at' => now(),
                'meta' => array_filter([
                    'recorded_by_admin' => Auth::id(),
                    'external_reference' => $validated['reference'] ?? null,
                    'note' => $validated['note'] ?? null,
                ]),
            ]);

            // A full or balance payment settles the order: marks it paid and
            // moves pending_payment → in_progress. A deposit only records
            // the money received.
            if (in_array($type, ['full', 'balance'], true)) {
                $payment->markSuccessful();
            }

            return $payment;
        });

        $emailed = $client->user ? ' A receipt was emailed to the client.' : '';

        return back()->with('status', "Payment {$payment->reference} of ₦".number_format((float) $payment->amount, 2)." recorded.{$emailed}");
    }

    /**
     * Email the client an invoice for their unpaid orders — all of them, or
     * just the ones ticked.
     */
    public function sendInvoice(Request $request, Client $client): RedirectResponse
    {
        $validated = $request->validate([
            'order_ids' => ['nullable', 'array'],
            'order_ids.*' => ['integer'],
            'engagement_ids' => ['nullable', 'array'],
            'engagement_ids.*' => ['integer'],
            'note' => ['nullable', 'string', 'max:2000'],
        ]);

        $orders = ClientInvoicing::invoiceable($client);
        $bundles = ClientInvoicing::invoiceableBundles($client);

        // Ticking specific rows narrows the invoice; ticking none sends all.
        if (! empty($validated['order_ids']) || ! empty($validated['engagement_ids'])) {
            $orders = $orders->whereIn('id', $validated['order_ids'] ?? [])->values();
            $bundles = $bundles->whereIn('id', $validated['engagement_ids'] ?? [])->values();
        }

        $reference = ClientInvoicing::send($client, $orders, Auth::id(), $validated['note'] ?? null, $bundles);

        if ($reference === null) {
            return back()->withErrors(['invoice' => 'There is nothing unpaid to invoice for this client.']);
        }

        return back()->with('status', "Invoice {$reference} emailed to {$client->email}.");
    }
}
