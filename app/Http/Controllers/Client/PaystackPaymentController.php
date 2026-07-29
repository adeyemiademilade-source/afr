<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\BrandingOrder;
use App\Models\DigitalMarketingOrder;
use App\Models\Engagement;
use App\Models\Payment;
use App\Models\VirtualAddressOrder;
use App\Services\PaystackService;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;
use App\Models\ServiceOrder;

class PaystackPaymentController extends Controller
{
    public function __construct(protected PaystackService $paystack) {}

    public function initialize(Request $request, string $type, int $id): RedirectResponse
    {
        abort_unless(array_key_exists($type, Payment::PAYABLE_TYPES), 404);

        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $modelClass = Payment::PAYABLE_TYPES[$type];
        $payable = $modelClass::findOrFail($id);

        abort_unless($payable->client_id === $client->id, 403);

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