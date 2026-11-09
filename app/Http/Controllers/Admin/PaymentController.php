<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\Payment;
use App\Models\PaymentChargeSetting;
use App\Support\PaymentCharges;
use App\Support\PaymentProof;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use App\Models\ServiceOrder;
use Inertia\Inertia;
use Inertia\Response;

class PaymentController extends Controller
{
    public function index(Request $request): Response
    {
        $payments = Payment::query()
            ->with(['client:id,name', 'payable', 'confirmedByUser:id,name', 'refundedByUser:id,name'])
            ->when($request->string('status')->toString(), fn ($q, $status) =>
                $q->where('status', $status)
            )
            ->when($request->string('provider')->toString(), fn ($q, $provider) =>
                $q->where('provider', $provider)
            )
            ->latest()
            ->paginate(20)
            ->withQueryString();

        \App\Support\Attention::flag($payments);

        return Inertia::render('admin/payments/Index', [
            'payments' => $payments,
            'filters' => $request->only(['status', 'provider']),
            'stats' => [
                // Excludes the VAT and gateway fees collected on top of prices.
                'total_revenue' => Payment::netRevenue(),
                'vat_collected' => (float) Payment::where('status', 'success')->sum('vat_amount'),
                'fees_collected' => (float) Payment::where('status', 'success')->sum('gateway_fee'),
                'successful' => Payment::where('status', 'success')->count(),
                'pending' => Payment::where('status', 'pending')->count(),
                'refunded' => Payment::where('status', 'refunded')->count(),
            ],
            'chargeSettings' => self::chargeSettingsPayload(),
            'clients' => Client::select('id', 'name')->orderBy('name')->get(),
            // 'amount' isn't a real column anymore (see the amount() accessor
            // on Engagement, which sums serviceOrders.amount) — select the
            // real columns only, and eager-load serviceOrders so the accessor
            // doesn't fire a query per row when it's serialized for the frontend.
            'engagements' => Engagement::select('id', 'reference', 'client_id')
                ->with('serviceOrders:id,engagement_id,amount')
                ->get(),
            // brandingOrders / virtualAddressOrders removed — BrandingOrder
            // and VirtualAddressOrder no longer exist (tables dropped,
            // see the service-order unification design doc). Every order
            // those used to represent is a ServiceOrder now; serviceOrders
            // below already covers them, nothing else needed to replace
            // the two removed keys.
            'serviceOrders' => ServiceOrder::select('id', 'reference', 'client_id', 'amount')->get(),
        ]);
    }

    /**
     * Save the VAT percentage and the payment gateway fee policy. Admin only:
     * these change what every customer is charged, so a staff member with just
     * the payments module can't edit them.
     */
    public function updateCharges(Request $request): \Illuminate\Http\RedirectResponse
    {
        abort_unless($request->user()?->hasRole('admin'), 403);

        $data = $request->validate([
            'vat_enabled' => ['required', 'boolean'],
            'vat_rate' => ['required', 'numeric', 'min:0', 'max:100'],
            'vat_label' => ['nullable', 'string', 'max:20'],
            'pass_gateway_fee' => ['required', 'boolean'],
            'fee_percent' => ['required', 'numeric', 'min:0', 'max:20'],
            'fee_flat' => ['required', 'numeric', 'min:0', 'max:100000'],
            'fee_flat_waived_below' => ['nullable', 'numeric', 'min:0'],
            'fee_cap' => ['nullable', 'numeric', 'min:0'],
        ]);

        $data['vat_label'] = trim((string) ($data['vat_label'] ?? '')) ?: 'VAT';
        // A blank (or 0) cap means "no cap"; a blank waiver means "flat fee always applies".
        $data['fee_cap'] = filled($data['fee_cap'] ?? null) && (float) $data['fee_cap'] > 0 ? $data['fee_cap'] : null;
        $data['fee_flat_waived_below'] = filled($data['fee_flat_waived_below'] ?? null) ? $data['fee_flat_waived_below'] : null;

        PaymentChargeSetting::current()->update($data);

        return back()->with('status', 'Payment charges updated.');
    }

    /** @return array<string, mixed> The settings plus worked examples under them. */
    private static function chargeSettingsPayload(): array
    {
        $settings = PaymentChargeSetting::current();

        return [
            ...$settings->only([
                'vat_enabled', 'vat_rate', 'vat_label',
                'pass_gateway_fee', 'fee_percent', 'fee_flat', 'fee_flat_waived_below', 'fee_cap',
            ]),
            'examples' => collect([2000, 50000, 250000, 1000000])->map(fn ($price) => [
                'price' => $price,
                'card' => PaymentCharges::forCard($price, $settings),
                'transfer' => PaymentCharges::forTransfer($price, $settings),
            ])->all(),
        ];
    }

    /**
     * Manually record a payment (e.g. cash received in person). Gateway
     * payments (Paystack) should come in via a webhook-driven flow instead —
     * this is specifically for the "record it myself" admin case.
     */
    public function store(Request $request): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'payable_type' => ['required', Rule::in(array_keys(Payment::PAYABLE_TYPES))],
            'payable_id' => ['required', 'integer'],
            'amount' => ['required', 'numeric', 'min:0'],
            'type' => ['required', 'in:full,deposit,balance,refund'],
            'provider' => ['required', 'in:paystack,bank_transfer,other'],
            // Not 'refunded': a payment is refunded after it was received —
            // see refund().
            'status' => ['required', 'in:pending,success,failed'],
        ]);

        $modelClass = Payment::PAYABLE_TYPES[$validated['payable_type']];
        $payable = $modelClass::where('client_id', $validated['client_id'])->findOrFail($validated['payable_id']);

        $successful = $validated['status'] === 'success';

        $payment = Payment::create([
            'client_id' => $validated['client_id'],
            'payable_type' => $modelClass,
            'payable_id' => $payable->id,
            'amount' => $validated['amount'],
            'type' => $validated['type'],
            'provider' => $validated['provider'],
            'status' => $validated['status'],
            'transaction_ref' => 'MANUAL_' . strtoupper(uniqid()),
            'paid_at' => $successful ? now() : null,
            // Recording a payment as already received is confirming it.
            'confirmed_by_user_id' => $successful ? Auth::id() : null,
            'confirmed_at' => $successful ? now() : null,
        ]);

        if ($successful) {
            $this->settleIfFullPayment($payment);
        }

        return back()->with('status', 'Payment recorded.');
    }

    /**
     * Edit a payment's own details (not a status transition — use confirm()
     * for that). Useful for correcting a manually-recorded payment.
     */
    public function update(Request $request, Payment $payment): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'amount' => ['sometimes', 'numeric', 'min:0'],
            'type' => ['sometimes', 'in:full,deposit,balance,refund'],
            'provider' => ['sometimes', 'in:paystack,bank_transfer,other'],
            'status' => ['sometimes', 'in:pending,success,failed,refunded'],
        ]);

        $wasSuccessful = $payment->status === 'success';
        $newStatus = $validated['status'] ?? $payment->status;

        // A refunded payment is final — the order it paid was already marked
        // refunded. If the client pays again, that is a new payment.
        if ($payment->status === 'refunded' && $newStatus !== 'refunded') {
            return back()->withErrors(['payment' => "A refunded payment can't be changed back to {$newStatus}. Record a new payment instead."]);
        }

        // Refunding goes through Payment::refund() so the payment, its
        // order's label ("Refunded") and who/when are all kept in step —
        // never a bare status flip.
        if ($newStatus === 'refunded' && $payment->status !== 'refunded') {
            if (! $wasSuccessful) {
                return back()->withErrors(['payment' => 'Only a successful payment can be refunded.']);
            }

            unset($validated['status']);
            $payment->update($validated);
            $payment->refund(Auth::id());

            return back()->with('status', 'Payment refunded.');
        }

        // A successful payment has already marked its order paid; setting
        // it back to pending/failed would leave the order paid with no
        // payment behind it. Refunding it is the legitimate way out.
        if ($wasSuccessful && ! in_array($newStatus, ['success', 'refunded'], true)) {
            return back()->withErrors(['payment' => "A successful payment can't be set back to {$newStatus} — its order is already marked paid. Mark it refunded instead."]);
        }

        $becomesSuccessful = ! $wasSuccessful && $newStatus === 'success';

        if ($becomesSuccessful) {
            // Same record confirm() keeps: who accepted the money, and when.
            $validated['confirmed_by_user_id'] = Auth::id();
            $validated['confirmed_at'] = now();
            $validated['paid_at'] = now();
        }

        $payment->update($validated);

        if ($becomesSuccessful) {
            $this->settleIfFullPayment($payment);
        }

        return back()->with('status', 'Payment updated.');
    }

    /**
     * Manually confirm a pending bank-transfer payment — the "Confirm"
     * button shown only for pending + Bank rows in ModulePayments.
     */
    public function confirm(Payment $payment): \Illuminate\Http\RedirectResponse
    {
        if ($payment->provider !== 'bank_transfer' || $payment->status !== 'pending') {
            return back()->withErrors(['payment' => 'Only pending bank transfers can be manually confirmed.']);
        }

        $payment->update([
            // Only an advisor has an Advisor row; admin/staff — who do
            // nearly all the confirming — don't, so that column alone left
            // the confirmer unrecorded. confirmed_by_user_id is whoever
            // clicked Confirm, whatever their role.
            'confirmed_by' => \App\Models\Advisor::where('user_id', Auth::id())->value('id'),
            'confirmed_by_user_id' => Auth::id(),
            'confirmed_at' => now(),
        ]);

        // Was: $payment->update(['status' => 'success', ...]) followed by
        // $payment->payable?->update(['paid' => true]). That second call
        // silently did nothing for an Engagement — 'paid' isn't a real
        // column there (it's a computed accessor summed from its
        // serviceOrders, see Engagement::paid()), so confirming a
        // bank-transfer payment for a bundled registration order left
        // the order looking unpaid everywhere else in the admin/client
        // UI even though the Payment row itself said "success". Every
        // other success path (Paystack's webhook, the client's own bank-
        // transfer confirmation) already goes through markSuccessful(),
        // which knows to cascade onto every non-cancelled ServiceOrder
        // under an Engagement — this now does too.
        $payment->markSuccessful();

        return back()->with('status', 'Payment confirmed.');
    }

    /**
     * Refund a successful payment. The payment reads "refunded", and the
     * order it paid (if this was the payment that settled it) reads
     * "Refunded" in the client portal and the admin pages instead of
     * "Paid" — see Payment::refund(). The reason is optional and kept on
     * the payment, with who refunded it and when.
     */
    public function refund(Request $request, Payment $payment): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        if ($payment->status !== 'success') {
            return back()->withErrors(['payment' => 'Only a successful payment can be refunded.']);
        }

        $payment->refund(Auth::id(), $validated['reason'] ?? null);

        return back()->with('status', 'Payment refunded.');
    }

    /**
     * A successful payment that settles the order (a full or balance
     * payment) marks what it paid for as paid — through markSuccessful(),
     * which cascades onto every non-cancelled ServiceOrder of an
     * Engagement and moves pending_payment to in_progress. The old
     * `$payable->update(['paid' => true])` did nothing for an Engagement
     * (paid is computed there, not a column) and never touched an order's
     * status. A deposit only records money received, and a refund can't
     * pay for anything, so neither marks the order paid.
     */
    protected function settleIfFullPayment(Payment $payment): void
    {
        if (in_array($payment->type, ['full', 'balance'], true)) {
            $payment->markSuccessful();
        }
    }

    /** The proof of payment a client uploaded with their bank transfer. */
    public function proof(Payment $payment)
    {
        return PaymentProof::response($payment);
    }
}