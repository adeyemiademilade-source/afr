<?php

namespace App\Http\Controllers\Concerns;

use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;

/**
 * Creates a pending Payment row for a payable and hands off to Paystack,
 * redirecting the browser straight to the hosted checkout page.
 *
 * This is the same bookkeeping PaystackPaymentController::initialize()
 * already did for an order that exists ahead of time (a client visiting
 * their own portal page and clicking "Pay"). It's pulled out here so it
 * can also be called the moment an order is *created* — e.g. the public
 * virtual-address CTA modal has no portal page to redirect back to
 * mid-flow, so VirtualAddressOrderController::store() and
 * ServiceOrderController::store() call this directly right after
 * creating the record, when the request carries pay_now=1.
 *
 * Requires the using class to constructor-inject
 * App\Services\PaystackService as $this->paystack, same as
 * PaystackPaymentController.
 */
trait InitializesPaystackPayment
{
    /**
     * @param  \Illuminate\Database\Eloquent\Model  $payable  Any model in
     *         Payment::PAYABLE_TYPES (Engagement, BrandingOrder,
     *         VirtualAddressOrder, DigitalMarketingOrder, ServiceOrder).
     * @param  string  $type  The matching Payment::PAYABLE_TYPES key, e.g.
     *         'virtual-address-order' or 'service-order'.
     */
    protected function initializePaystackPayment(Request $request, $payable, string $type): RedirectResponse
    {
        abort_unless(array_key_exists($type, Payment::PAYABLE_TYPES), 404);

        if ($payable->paid) {
            return back()->withErrors(['payment' => 'This order is already paid.']);
        }

        if ($payable->payments()->whereIn('status', ['pending', 'success'])->exists()) {
            return back()->withErrors(['payment' => 'A payment for this order is already pending review.']);
        }

        $transactionRef = 'PSK_' . strtoupper(Str::uuid()->toString());

        $payment = Payment::create([
            'client_id' => $payable->client_id,
            'payable_type' => get_class($payable),
            'payable_id' => $payable->id,
            'amount' => $payable->amount,
            'type' => 'full',
            'provider' => 'paystack',
            'status' => 'pending',
            'transaction_ref' => $transactionRef,
        ]);

        try {
            $data = $this->paystack->initialize(
                email: $request->user()->email,
                amountNaira: (float) $payable->amount,
                reference: $transactionRef,
                callbackUrl: route('portal.payments.paystack.callback'),
                metadata: ['payment_id' => $payment->id, 'payable_type' => $type, 'payable_id' => $payable->id],
            );
        } catch (\RuntimeException $e) {
            $payment->update(['status' => 'failed']);

            return back()->withErrors(['payment' => 'Could not start payment: ' . $e->getMessage()]);
        }

        $payment->update(['meta' => ['access_code' => $data['access_code']]]);

        return redirect()->away($data['authorization_url']);
    }
}