<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\Payment;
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
            ->with(['client:id,name', 'payable'])
            ->when($request->string('status')->toString(), fn ($q, $status) =>
                $q->where('status', $status)
            )
            ->when($request->string('provider')->toString(), fn ($q, $provider) =>
                $q->where('provider', $provider)
            )
            ->latest()
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('admin/payments/Index', [
            'payments' => $payments,
            'filters' => $request->only(['status', 'provider']),
            'stats' => [
                'total_revenue' => Payment::where('status', 'success')->sum('amount'),
                'successful' => Payment::where('status', 'success')->count(),
                'pending' => Payment::where('status', 'pending')->count(),
                'refunded' => Payment::where('status', 'refunded')->count(),
            ],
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
            'status' => ['required', 'in:pending,success,failed,refunded'],
        ]);

        $modelClass = Payment::PAYABLE_TYPES[$validated['payable_type']];
        $payable = $modelClass::where('client_id', $validated['client_id'])->findOrFail($validated['payable_id']);

        $payment = Payment::create([
            'client_id' => $validated['client_id'],
            'payable_type' => $modelClass,
            'payable_id' => $payable->id,
            'amount' => $validated['amount'],
            'type' => $validated['type'],
            'provider' => $validated['provider'],
            'status' => $validated['status'],
            'transaction_ref' => 'MANUAL_' . strtoupper(uniqid()),
            'paid_at' => $validated['status'] === 'success' ? now() : null,
        ]);

        if ($validated['status'] === 'success') {
            $payable->update(['paid' => true]);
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

        $payment->update($validated);

        if (($validated['status'] ?? null) === 'success') {
            $payment->payable?->update(['paid' => true]);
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
            'confirmed_by' => \App\Models\Advisor::where('user_id', Auth::id())->value('id'),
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
}