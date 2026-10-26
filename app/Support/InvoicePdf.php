<?php

namespace App\Support;

use App\Models\Payment;
use Barryvdh\DomPDF\Facade\Pdf;

/**
 * The payment invoice as a PDF, built from the same `invoices.payment` view the
 * portal and admin "download invoice" buttons use, so an emailed invoice is
 * identical to a downloaded one.
 */
class InvoicePdf
{
    /** File name shown to the client, e.g. invoice-PAY-000123.pdf */
    public static function filename(Payment $payment): string
    {
        return "invoice-{$payment->reference}.pdf";
    }

    /** The raw PDF bytes. */
    public static function output(Payment $payment): string
    {
        $payment->loadMissing(['client', 'payable']);

        return Pdf::loadView('invoices.payment', ['payment' => $payment])->output();
    }
}
