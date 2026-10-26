<?php

namespace App\Support;

use App\Models\Document;
use App\Models\Payment;
use Illuminate\Support\Str;

/**
 * Client-safe shapes for the pieces both order view pages share. Built as
 * explicit arrays (rather than serializing the models) so nothing internal
 * leaks to the browser — Document.file_path, Payment.meta.access_code, and
 * anything vendor-related stay server-side.
 */
class ClientOrderPayload
{
    /**
     * @param  array<string, string>  $labels  document type slug => label, from the intake schema
     * @param  bool  $orderEditable  false once the order is completed/cancelled — locks replace/remove
     */
    public static function document(Document $document, array $labels = [], ?string $scope = null, bool $orderEditable = true): array
    {
        $isStaff = $document->source === 'staff';

        return [
            'id' => $document->id,
            'label' => $document->description ?: ($labels[$document->type] ?? Str::headline($document->type)),
            'type' => $document->type,
            'status' => $document->status,
            'rejection_reason' => $document->rejection_reason,
            'original_filename' => $document->original_filename,
            'size' => $document->formatted_size,
            'created_at' => $document->created_at,
            'source' => $document->source,
            // Advisors are shown by name everywhere in the portal; an
            // admin with no advisor record is just "the team".
            'uploaded_by' => $isStaff
                ? ($document->uploader?->user?->name ? $document->uploader->user->name . ' (advisor)' : 'DASFORMATION team')
                : null,
            'scope' => $scope,
            // Only the client's own, still-unreviewed uploads can be
            // withdrawn — mirrors Client\DocumentController::destroy().
            'can_remove' => $orderEditable && ! $isStaff && $document->status === 'pending',
            // A pending or rejected upload can be swapped for a new file
            // (which goes back to pending review); an approved one is
            // locked — mirrors Client\DocumentController::replace().
            'can_replace' => $orderEditable && ! $isStaff && in_array($document->status, ['pending', 'rejected'], true),
        ];
    }

    /**
     * An open "please send us X" ask. documentable_type/id are what the
     * upload form posts back (the whitelisted alias, never a class name).
     */
    public static function documentRequest(\App\Models\DocumentRequest $request): array
    {
        return [
            'id' => $request->id,
            'label' => $request->label,
            'note' => $request->note,
            'documentable_type' => $request->documentableAlias(),
            'documentable_id' => $request->documentable_id,
            'created_at' => $request->created_at,
        ];
    }

    public static function payment(Payment $payment): array
    {
        return [
            'id' => $payment->id,
            'reference' => $payment->reference,
            'provider' => $payment->provider,
            'status' => $payment->status,
            'amount' => $payment->amount,
            'submitted_ref' => $payment->meta['submitted_transaction_ref'] ?? null,
            'has_proof' => PaymentProof::has($payment),
            'created_at' => $payment->created_at,
            'paid_at' => $payment->paid_at,
        ];
    }
}
