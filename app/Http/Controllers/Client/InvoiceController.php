<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;

class InvoiceController extends Controller
{
    public function download(Request $request, Payment $payment)
    {
        $this->authorize($request, $payment);

        return Pdf::loadView('invoices.payment', ['payment' => $payment->load(['client', 'payable'])])
            ->download("invoice-{$payment->reference}.pdf");
    }

    public function preview(Request $request, Payment $payment)
    {
        $this->authorize($request, $payment);

        return Pdf::loadView('invoices.payment', ['payment' => $payment->load(['client', 'payable'])])
            ->stream("invoice-{$payment->reference}.pdf");
    }

    protected function authorize(Request $request, Payment $payment): void
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');
        abort_unless($payment->client_id === $client->id, 403);
        abort_unless($payment->status === 'success', 404, 'Invoice is only available for successful payments.');
    }
}