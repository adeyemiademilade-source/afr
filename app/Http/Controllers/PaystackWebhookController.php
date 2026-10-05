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
                // Amount/currency are checked inside; a mismatch is logged and
                // left for review, and we still answer 200 so Paystack stops retrying.
                $payment->markSuccessfulFromGateway($data);
            }
        }

        return response('', 200);
    }
}