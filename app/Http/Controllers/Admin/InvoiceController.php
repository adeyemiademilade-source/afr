<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use Barryvdh\DomPDF\Facade\Pdf;

class InvoiceController extends Controller
{
    public function download(Payment $payment)
    {
        abort_unless($payment->status === 'success', 404, 'Invoice is only available for successful payments.');

        $payment->load(['client', 'payable']);

        $pdf = Pdf::loadView('invoices.payment', ['payment' => $payment]);

        return $pdf->download("invoice-{$payment->reference}.pdf");
    }
}