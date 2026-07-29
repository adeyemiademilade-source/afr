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

        return Pdf::loadView('invoices.payment', ['payment' => $payment->load(['client', 'payable'])])
            ->download("invoice-{$payment->reference}.pdf");
    }

    public function preview(Payment $payment)
    {
        abort_unless($payment->status === 'success', 404, 'Invoice is only available for successful payments.');

        return Pdf::loadView('invoices.payment', ['payment' => $payment->load(['client', 'payable'])])
            ->stream("invoice-{$payment->reference}.pdf");
    }
}