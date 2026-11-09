<?php

namespace App\Http\Controllers;

use App\Support\PaymentCharges;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * What the cart summary shows under the subtotal: VAT, the card processing fee
 * (when the business passes it on) and the resulting total. DISPLAY only — the
 * amount actually charged is worked out again, from the real order, when the
 * customer pays (see InitializesPaystackPayment), so the figure posted here
 * can't change what anyone is billed.
 */
class CartChargesController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $data = $request->validate(['subtotal' => ['required', 'numeric', 'min:0', 'max:1000000000']]);

        return response()->json([
            'card' => PaymentCharges::forCard((float) $data['subtotal']),
            'transfer' => PaymentCharges::forTransfer((float) $data['subtotal']),
        ]);
    }
}
