<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class PaymentController extends Controller
{
    public function index(Request $request): Response
    {
        $payments = Payment::query()
            ->with(['client:id,name', 'engagement:id,reference'])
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
            'clients' => \App\Models\Client::select('id', 'name')->orderBy('name')->get(),
            'engagements' => \App\Models\Engagement::select('id', 'reference', 'client_id', 'amount')->get(),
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
            'engagement_id' => ['required', 'exists:engagements,id'],
            'amount' => ['required', 'numeric', 'min:0'],
            'type' => ['required', 'in:full,deposit,balance,refund'],
            'provider' => ['required', 'in:paystack,bank_transfer,other'],
            'status' => ['required', 'in:pending,success,failed,refunded'],
        ]);

        $payment = Payment::create([
            ...$validated,
            'transaction_ref' => 'MANUAL_' . strtoupper(uniqid()),
            'paid_at' => $validated['status'] === 'success' ? now() : null,
        ]);

        if ($validated['status'] === 'success') {
            $payment->engagement?->update(['paid' => true]);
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
            $payment->engagement?->update(['paid' => true]);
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
            'status' => 'success',
            'confirmed_by' => \App\Models\Advisor::where('user_id', Auth::id())->value('id'),
            'confirmed_at' => now(),
            'paid_at' => now(),
        ]);

        if ($payment->engagement) {
            $payment->engagement->update(['paid' => true]);
        }

        return back()->with('status', 'Payment confirmed.');
    }
}
