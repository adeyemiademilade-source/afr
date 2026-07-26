<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Services\PaystackService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

class PaystackWebhookController extends Controller
{
    public function __construct(protected PaystackService $paystack) {}

    public function handle(Request $request): Response
    {
        $signature = $request->header('x-paystack-signature');

        if (! $this->paystack->verifyWebhookSignature($request->getContent(), $signature)) {
            Log::warning('Paystack webhook: invalid signature');

            return response('', 400);
        }

        $event = $request->input('event');
        $data = $request->input('data', []);

        if ($event === 'charge.success') {
            $payment = Payment::where('transaction_ref', $data['reference'] ?? null)->first();

            if ($payment && $payment->status !== 'success') {
                $payment->update([
                    'status' => 'success',
                    'paid_at' => now(),
                    'meta' => array_merge($payment->meta ?? [], ['gateway_response' => $data['gateway_response'] ?? null]),
                ]);

                $payment->payable?->update(['paid' => true]);
            }
        }

        return response('', 200);
    }
}