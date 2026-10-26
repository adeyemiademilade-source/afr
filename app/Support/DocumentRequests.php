<?php

namespace App\Support;

use App\Models\DocumentRequest;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Notifications\DocumentsRequestedNotification;

/**
 * "Please send us X" — creating and cancelling document requests, shared by
 * the advisor screens (AdvisorCaseController) and the admin/staff screens
 * (Admin\DocumentRequestController) so the rules can't drift apart: closed
 * work refuses, a duplicate open label refuses, the client is notified, and
 * every ask or cancellation lands in the audit trail.
 *
 * create() / cancel() return [flashKey, message] — 'status' on success,
 * 'error' when refused — for the caller to flash back to the page.
 */
class DocumentRequests
{
    /** @return array{0: string, 1: string} */
    public static function create(User $by, Engagement|ServiceOrder $target, array $validated, bool $byAdvisor): array
    {
        // Closed work can't take uploads (Client\DocumentController::replace
        // refuses the same way), so asking would only confuse the client.
        if (! $target->isClientEditable()) {
            return ['error', 'This is already closed, so the client can no longer upload to it.'];
        }

        $label = trim($validated['label']);

        $duplicate = $target->documentRequests()->open()
            ->whereRaw('LOWER(label) = ?', [mb_strtolower($label)])
            ->exists();

        if ($duplicate) {
            return ['error', "You've already asked the client for \"{$label}\"."];
        }

        $documentRequest = $target->documentRequests()->create([
            'client_id' => $target->client_id,
            'label' => $label,
            'note' => $validated['note'] ?? null,
            'status' => DocumentRequest::STATUS_OPEN,
            'requested_by_user_id' => $by->id,
        ]);

        [$engagementId, $orderId] = self::anchors($target);
        CaseActivityLog::record('document_requested', $engagementId, $orderId, [
            'label' => $label,
            'note' => $documentRequest->note,
        ]);

        $target->loadMissing('client.user');
        $target->client?->user?->notify(new DocumentsRequestedNotification(
            $target,
            ($byAdvisor ? 'Your advisor has asked for a document: ' : 'We need a document from you: ') . $label . '.',
            $documentRequest->note,
        ));

        return ['status', 'Request sent to the client.'];
    }

    /** @return array{0: string, 1: string} */
    public static function cancel(DocumentRequest $documentRequest): array
    {
        if ($documentRequest->status !== DocumentRequest::STATUS_OPEN) {
            return ['error', 'This request has already been closed.'];
        }

        $documentRequest->update(['status' => DocumentRequest::STATUS_CANCELLED]);

        [$engagementId, $orderId] = self::anchors($documentRequest->documentable);
        CaseActivityLog::record('document_request_cancelled', $engagementId, $orderId, ['label' => $documentRequest->label]);

        return ['status', 'Request cancelled.'];
    }

    /**
     * Open requests as the pages show them. $cancelUrl builds each row's
     * cancel link; $filingLabels (order id => "REF · Service") names the
     * filing a request is about when the list spans a whole case.
     *
     * @param  iterable<DocumentRequest>  $requests
     * @param  array<int, string>  $filingLabels
     */
    public static function payloads(iterable $requests, callable $cancelUrl, array $filingLabels = []): array
    {
        return collect($requests)
            ->map(fn (DocumentRequest $r) => [
                'id' => $r->id,
                'label' => $r->label,
                'note' => $r->note,
                'created_at' => $r->created_at,
                'cancel_url' => $cancelUrl($r),
                'filing' => $r->documentable_type === ServiceOrder::class ? ($filingLabels[$r->documentable_id] ?? null) : null,
            ])
            ->values()
            ->all();
    }

    /** [engagement_id, service_order_id] a request/document row is anchored to. */
    public static function anchors(mixed $documentable): array
    {
        return match (true) {
            $documentable instanceof ServiceOrder => [$documentable->engagement_id, $documentable->id],
            $documentable instanceof Engagement => [$documentable->id, null],
            default => [null, null],
        };
    }
}
