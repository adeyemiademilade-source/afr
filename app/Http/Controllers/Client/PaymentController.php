<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Support\OrderPaymentState;
use App\Support\PaymentCharges;
use App\Support\PaymentProof;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;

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

        // Staff confirm a transfer against the client's receipt, so the
        // proof is mandatory — a bare reference number can't be checked.
        $validated = $request->validate([
            'transaction_ref' => ['required', 'string', 'max:255'],
            'proof' => ['required', 'file', 'max:10240', 'mimes:pdf,jpg,jpeg,png'],
        ], [
            'proof.required' => 'Please attach your proof of payment — a receipt or a screenshot of the transfer.',
            'proof.mimes' => 'Proof of payment must be a PDF, JPG or PNG file.',
            'proof.max' => 'Proof of payment must be 10 MB or smaller.',
            'proof.uploaded' => 'The proof of payment could not be uploaded. Please try a smaller file.',
        ]);

        // The payment and its proof are saved together: no "pending" transfer
        // without a receipt behind it.
        DB::transaction(function () use ($payable, $validated) {
            $payment = Payment::create([
                'client_id' => $payable->client_id,
                'payable_type' => get_class($payable),
                'payable_id' => $payable->id,
                ...Payment::chargeColumns(PaymentCharges::forTransfer((float) $payable->amount)),
                'type' => 'full',
                'provider' => 'bank_transfer',
                'status' => 'pending',
                'meta' => ['submitted_transaction_ref' => $validated['transaction_ref']],
                'transaction_ref' => 'MANUAL_' . strtoupper(uniqid()),
            ]);

            PaymentProof::store($payment, $validated['proof']);
        });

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

    /** The client's own uploaded proof of payment, streamed (never publicly addressable). */
    public function proof(Request $request, Payment $payment)
    {
        $client = $request->user()->client;
        abort_unless($client && $payment->client_id === $client->id, 403);

        return PaymentProof::response($payment);
    }
}