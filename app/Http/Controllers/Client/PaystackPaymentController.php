<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Concerns\InitializesPaystackPayment;
use App\Http\Controllers\Controller;
use App\Models\BrandingOrder;
use App\Models\DigitalMarketingOrder;
use App\Models\Engagement;
use App\Models\Payment;
use App\Models\VirtualAddressOrder;
use App\Services\PaystackService;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use App\Models\ServiceOrder;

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
    public function initialize(Request $request, string $type, int $id): RedirectResponse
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

            if ($data['status'] === 'success') {
                $payment->update([
                    'status' => 'success',
                    'paid_at' => now(),
                    'meta' => array_merge($payment->meta ?? [], ['gateway_response' => $data['gateway_response'] ?? null]),
                ]);
                $payment->payable?->update(['paid' => true]);
            } else {
                $payment->update(['status' => 'failed']);

                return redirect($this->returnRoute($payment))
                    ->withErrors(['payment' => 'Payment was not successful.']);
            }
        }

        return redirect($this->returnRoute($payment))->with('status', 'Payment confirmed.');
    }

    
    protected function returnRoute(Payment $payment): string
    {
        return match ($payment->payable_type) {
            Engagement::class => route('portal.business-registration.show', $payment->payable_id),
            BrandingOrder::class => route('portal.branding-orders.show', $payment->payable_id),
            VirtualAddressOrder::class => route('portal.virtual-address.show', $payment->payable_id),
            DigitalMarketingOrder::class => route('portal.digital-marketing.show', $payment->payable_id),
            ServiceOrder::class => route('portal.services.show', $payment->payable_id),
            default => route('portal.dashboard'),
        };
    }
}