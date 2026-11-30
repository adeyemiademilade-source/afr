<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Concerns\InitializesPaystackPayment;
use App\Http\Controllers\Controller;
use App\Models\BrandingOrder;
use App\Models\DigitalMarketingOrder;
use App\Models\Engagement;
use App\Support\SessionCart;
use App\Models\Payment;
use App\Models\QuoteInvoice;
use App\Models\VirtualAddressOrder;
use App\Services\PaystackService;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use App\Models\ServiceOrder;
use Symfony\Component\HttpFoundation\Response;

class PaystackPaymentController extends Controller
{
    use InitializesPaystackPayment;

    public function __construct(protected PaystackService $paystack) {}

    /**
     * Pay for an order that already exists (the normal portal-page path).
     * The create-and-pay-in-one-request path used by public flows like the
     * virtual-address CTA modal goes through initializePaystackPayment()
     * directly from the relevant store() method instead of this action.
     */
    public function initialize(Request $request, string $type, int $id): Response
    {
        abort_unless(array_key_exists($type, Payment::PAYABLE_TYPES), 404);

        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $modelClass = Payment::PAYABLE_TYPES[$type];
        $payable = $modelClass::findOrFail($id);

        abort_unless($payable->client_id === $client->id, 403);

        return $this->initializePaystackPayment($request, $payable, $type);
    }

    public function callback(Request $request): RedirectResponse
    {
        $reference = $request->query('reference');
        $payment = Payment::where('transaction_ref', $reference)->firstOrFail();

        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');
        abort_unless($payment->client_id === $client->id, 403);

        if ($payment->status !== 'success') {
            try {
                $data = $this->paystack->verify($reference);
            } catch (\RuntimeException $e) {
                return redirect($this->returnRoute($payment))
                    ->withErrors(['payment' => 'Could not verify payment: ' . $e->getMessage()]);
            }

            if (($data['status'] ?? null) === 'success') {
                if (! $payment->markSuccessfulFromGateway($data)) {
                    return redirect($this->returnRoute($payment))
                        ->withErrors(['payment' => "We received your payment, but the amount didn't match this order, so it has been held for review. Please contact support quoting reference {$payment->transaction_ref}."]);
                }
            } elseif (in_array($data['status'] ?? null, ['abandoned', 'pending', 'ongoing', 'processing', 'queued'], true)) {
                // Not a failure: the customer closed the window or the bank
                // is still processing. Leave the payment as it is so a late
                // success (webhook or a later visit here) can still settle it.
                return redirect($this->returnRoute($payment))
                    ->withErrors(['payment' => 'This payment has not been completed yet. If you were charged, it will update automatically within a few minutes; otherwise you can try again.']);
            } else {
                $payment->update(['status' => 'failed']);

                return redirect($this->returnRoute($payment))
                    ->withErrors(['payment' => 'Payment was not successful.']);
            }
        }

        // A paid cart checkout empties what it bought from the session
        // cart (anything left — e.g. a quote-only service — stays).
        if ($payment->payable_type === Engagement::class && $payment->payable?->source === 'cart') {
            SessionCart::forgetPurchased($payment->payable->loadMissing('serviceOrders'));
        }

        return redirect($this->returnRoute($payment))->with('status', 'Payment confirmed.');
    }

    
    /**
     * An Engagement created from the public cart checkout (see
     * CartController::checkout()) is routed to the post-payment intake
     * step (CartController::intake()) instead of the business-
     * registration show page, which assumes wizard-collected fields a
     * cart Engagement never has yet.
     *
     * An Engagement raised from a quote invoice (source === 'quote', see
     * Client\QuoteInvoiceController::pay()) goes to My Orders instead.
     *
     * Identified by engagements.source === 'cart' — package_id alone no
     * longer works, since a cart can now hold a package. The
     * package_id === null fallback covers cart Engagements created
     * before that column existed.
     */
    protected function returnRoute(Payment $payment): string
    {
        // A payment started from the invoice page returns to it (a relative
        // path stored in the payment's meta when it was created).
        $returnTo = $payment->meta['return_to'] ?? null;

        if (is_string($returnTo) && str_starts_with($returnTo, '/') && ! str_starts_with($returnTo, '//')) {
            return url($returnTo);
        }

        return match ($payment->payable_type) {
            Engagement::class => match (true) {
                // Paid from a quote invoice: straight to My Orders.
                $payment->payable?->source === 'quote' => $this->quoteReturnRoute($payment),
                $payment->payable
                    && ($payment->payable->source === 'cart' || $payment->payable->package_id === null) => route('portal.cart.intake', $payment->payable_id),
                default => route('portal.business-registration.show', $payment->payable_id),
            },
            BrandingOrder::class => route('portal.branding-orders.show', $payment->payable_id),
            VirtualAddressOrder::class => route('portal.virtual-address.show', $payment->payable_id),
            DigitalMarketingOrder::class => route('portal.digital-marketing.show', $payment->payable_id),
            ServiceOrder::class => route('portal.services.show', $payment->payable_id),
            default => route('portal.dashboard'),
        };
    }

    /**
     * Where a quote-invoice payment returns to: My Orders once it is paid;
     * back to the invoice page when it isn't (abandoned, failed or held for
     * review), where the error is shown and the sender can try again.
     */
    protected function quoteReturnRoute(Payment $payment): string
    {
        if ($payment->status !== 'success') {
            $invoice = QuoteInvoice::where('engagement_id', $payment->payable_id)->first();

            if ($invoice) {
                return route('quote-invoices.show', ['token' => $invoice->token]);
            }
        }

        return route('portal.services.index');
    }
}