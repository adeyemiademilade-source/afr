<?php

namespace App\Http\Controllers\Concerns;

use App\Models\Payment;
use App\Support\OrderPaymentState;
use App\Support\PaymentCharges;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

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
     * @param  float|null  $amount  Charge this instead of the payable's own
     *         amount — only for an ADD-ON payment against an Engagement
     *         that is already paid (Client\CartController::storeIntake()'s
     *         add-on purchase). Skips the "already paid" guards below,
     *         because the point is to take a further, separate payment;
     *         the caller is responsible for having checked the payable is
     *         in a state that may take one.
     * @param  string  $paymentType  Payment::type — 'full' normally; 'balance'
     *         for what is left on an order that was already part-paid (the
     *         invoice page, Client\InvoicePageController).
     * @param  array<string, mixed>  $meta  Stored on the Payment row
     *         (Payment::markSuccessful() reads addon_service_ids from it).
     */
    protected function initializePaystackPayment(Request $request, $payable, string $type, ?float $amount = null, array $meta = [], string $paymentType = 'full'): Response
    {
        abort_unless(array_key_exists($type, Payment::PAYABLE_TYPES), 404);

        if ($amount === null) {
            // paid / cancelled / awaiting a quote / bank transfer already
            // submitted — see OrderPaymentState.
            if ($reason = OrderPaymentState::blockReason($payable)) {
                return back()->withErrors(['payment' => $reason]);
            }

            if ($payable->payments()->where('status', 'success')->exists()) {
                return back()->withErrors(['payment' => 'This order is already paid.']);
            }
        }

        // The order's price, then what the customer is actually charged: price +
        // VAT + (if staff pass it on) Paystack's fee — see PaymentCharges.
        $charges = PaymentCharges::forCard($amount ?? (float) $payable->amount);
        $chargeAmount = $charges['total'];

        // A card checkout the client opened and walked away from stays
        // 'pending' forever, and used to block every later attempt with
        // "already pending review" — with no way to pay at all. Settle
        // any such earlier attempt first: if Paystack says it actually
        // went through, record that instead of charging twice; otherwise
        // retire it as failed and start a fresh one. (If a "failed" one
        // is somehow completed later, the webhook still marks it paid —
        // it only skips payments that are already 'success'.)
        foreach ($payable->payments()->where('status', 'pending')->where('provider', 'paystack')->get() as $earlier) {
            try {
                $result = $this->paystack->verify($earlier->transaction_ref);
            } catch (\RuntimeException | ConnectionException $e) {
                Log::warning('Paystack re-verify of earlier attempt failed', [
                    'payment_id' => $earlier->id,
                    'error' => $e->getMessage(),
                ]);

                return back()->withErrors(['payment' => "We couldn't confirm your earlier payment attempt just yet — please try again in a moment."]);
            }

            if (($result['status'] ?? null) === 'success') {
                if (! $earlier->markSuccessfulFromGateway($result)) {
                    return back()->withErrors(['payment' => "Your earlier payment didn't match this order's amount, so it has been held for review. Please contact support quoting reference {$earlier->transaction_ref}."]);
                }

                return back()->with('status', 'Payment confirmed.');
            }

            $earlier->update(['status' => 'failed']);
        }

        $transactionRef = 'PSK_' . strtoupper(Str::uuid()->toString());

        $payment = Payment::create([
            'client_id' => $payable->client_id,
            'payable_type' => get_class($payable),
            'payable_id' => $payable->id,
            ...Payment::chargeColumns($charges),
            'type' => $paymentType,
            'provider' => 'paystack',
            'status' => 'pending',
            'transaction_ref' => $transactionRef,
            'meta' => $meta !== [] ? $meta : null,
        ]);

        try {
            $data = $this->paystack->initialize(
                email: $request->user()->email,
                amountNaira: $chargeAmount,
                reference: $transactionRef,
                callbackUrl: route('portal.payments.paystack.callback'),
                metadata: ['payment_id' => $payment->id, 'payable_type' => $type, 'payable_id' => $payable->id],
            );
        } catch (\RuntimeException | ConnectionException $e) {
            // ConnectionException (DNS/SSL/timeout reaching api.paystack.co)
            // is NOT a RuntimeException — before it was caught here it
            // escaped as a bare 500, which the cart page swallowed. Log the
            // real reason so a bad/missing PAYSTACK_SECRET_KEY or SSL issue
            // is diagnosable from storage/logs/laravel.log.
            Log::error('Paystack initialize failed', [
                'payment_id' => $payment->id,
                'payable' => get_class($payable) . '#' . $payable->id,
                'error' => $e->getMessage(),
            ]);
            $payment->update(['status' => 'failed']);

            $reason = $e instanceof ConnectionException
                ? 'could not reach the payment provider, please try again in a moment'
                : $e->getMessage();

            return back()->withErrors(['payment' => 'Could not start payment: ' . $reason]);
        }

        // Merge, don't replace — $meta (e.g. the add-on service ids) must
        // survive alongside the access code.
        $payment->update(['meta' => array_merge($payment->meta ?? [], ['access_code' => $data['access_code']])]);

        // Paystack's hosted checkout is an external, cross-origin page —
        // it can't be loaded inside the modal/wizard, and it can't be
        // reached via a plain redirect()->away() either, because this
        // whole submit path is fired through Inertia's router.post(),
        // which is an XHR-based visit under the hood. A normal 302 to an
        // external origin either gets blocked by the browser (no CORS
        // headers on Paystack's checkout page) or otherwise never turns
        // into a real navigation, so the client just sees the modal sit
        // there with no error and no visible change.
        //
        // Inertia::location() is the documented fix for exactly this:
        // it responds 409 with an X-Inertia-Location header instead of a
        // redirect, and Inertia's JS client specifically watches for that
        // and does a hard `window.location` navigation in response,
        // taking the browser fully out of the SPA and onto Paystack's
        // page as intended.
        return Inertia::location($data['authorization_url']);
    }
}