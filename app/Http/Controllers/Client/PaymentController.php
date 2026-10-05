<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Support\OrderPaymentState;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;

/**
 * Client-initiated bank-transfer payment against any of their own
 * payable records (Payment::PAYABLE_TYPES).
 */
class PaymentController extends Controller
{
    public function store(Request $request, string $type, int $id): RedirectResponse
    {
        $payable = $this->resolvePayable($request, $type, $id);

        if ($reason = OrderPaymentState::blockReason($payable)) {
            return back()->withErrors(['payment' => $reason]);
        }

        if ($payable->payments()->whereIn('status', ['pending', 'success'])->exists()) {
            return back()->withErrors(['payment' => 'A payment for this order is already pending review.']);
        }

        $validated = $request->validate([
            'transaction_ref' => ['required', 'string', 'max:255'],
        ]);

        Payment::create([
            'client_id' => $payable->client_id,
            'payable_type' => get_class($payable),
            'payable_id' => $payable->id,
            'amount' => $payable->amount,
            'type' => 'full',
            'provider' => 'bank_transfer',
            'status' => 'pending',
            'meta' => ['submitted_transaction_ref' => $validated['transaction_ref']],
            'transaction_ref' => 'MANUAL_' . strtoupper(uniqid()),
        ]);

        return back()->with('status', "Payment submitted — we'll confirm it shortly.");
    }

    protected function resolvePayable(Request $request, string $type, int $id)
    {
        abort_unless(array_key_exists($type, Payment::PAYABLE_TYPES), 404);

        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $modelClass = Payment::PAYABLE_TYPES[$type];
        $payable = $modelClass::findOrFail($id);

        abort_unless($payable->client_id === $client->id, 403);

        return $payable;
    }
}