<?php

namespace App\Support;

use App\Models\Payment;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Proof of payment for a bank transfer: the receipt or transfer screenshot
 * a client must attach when they say "I've made the transfer" (see
 * Client\PaymentController::store()). Staff open it before confirming the
 * payment (Admin\PaymentController::confirm()).
 *
 * Stored privately on the local disk — never publicly addressable — with
 * the file's details in the payment's own meta.proof, so no schema change
 * is needed. Both the client and the admin routes stream it through
 * response() after checking who is asking.
 */
class PaymentProof
{
    public const DISK = 'local';

    public static function store(Payment $payment, UploadedFile $file): void
    {
        $path = $file->store("payment-proofs/{$payment->id}", self::DISK);

        $payment->update(['meta' => array_merge($payment->meta ?? [], [
            'proof' => [
                'path' => $path,
                'original_filename' => $file->getClientOriginalName(),
                'mime_type' => $file->getMimeType(),
                'size_bytes' => $file->getSize(),
                'uploaded_at' => now()->toIso8601String(),
            ],
        ])]);
    }

    public static function has(Payment $payment): bool
    {
        return ! empty($payment->meta['proof']['path']);
    }

    public static function response(Payment $payment): StreamedResponse
    {
        $proof = $payment->meta['proof'] ?? null;

        abort_unless(
            $proof && Storage::disk(self::DISK)->exists($proof['path']),
            404,
            'No proof of payment was uploaded for this payment.'
        );

        return Storage::disk(self::DISK)->response(
            $proof['path'],
            $proof['original_filename'] ?? 'proof-of-payment',
            [
                'Content-Type' => $proof['mime_type'] ?? 'application/octet-stream',
                // Served as uploaded; never let a browser second-guess the type.
                'X-Content-Type-Options' => 'nosniff',
            ]
        );
    }
}
