<?php

namespace App\Support;

use App\Models\Advisor;
use App\Models\CaseActivity;
use App\Models\Document;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use Illuminate\Support\Facades\Auth;

/**
 * Writes the audit trail (case_activities). Called only from the model
 * observers, so every code path that changes a case or filing — an
 * advisor's form, an admin screen, the payment webhook, a seeder — is
 * recorded the same way without each controller remembering to.
 *
 * The actor is whoever is signed in; with nobody signed in (webhook,
 * queue, console) the row is attributed to "System".
 *
 * Limits worth knowing: a mass query update (e.g. assign-advisor syncing
 * the case's unassigned filings, or Model::query()->update()) fires no
 * model events, so those individual filing changes aren't logged — the
 * case-level "assigned to X" row covers that one.
 */
class CaseActivityLog
{
    public static function record(
        string $event,
        ?int $engagementId,
        ?int $serviceOrderId,
        array $properties = [],
    ): CaseActivity {
        $user = Auth::user();

        $role = $user?->role instanceof \BackedEnum ? $user->role->value : $user?->role;

        return CaseActivity::create([
            'engagement_id' => $engagementId,
            'service_order_id' => $serviceOrderId,
            'actor_user_id' => $user?->id,
            'actor_name' => $user?->name,
            // The portal calls the `agent` role "advisor".
            'actor_role' => $role === 'agent' ? 'advisor' : $role,
            'event' => $event,
            'properties' => $properties ?: null,
        ]);
    }

    // ---- filings -------------------------------------------------------

    public static function orderCreated(ServiceOrder $order): void
    {
        self::record('created', $order->engagement_id, $order->id, ['status' => $order->status]);

        if ($order->advisor_id) {
            self::record('advisor_assigned', $order->engagement_id, $order->id, [
                'from' => null,
                'to' => self::advisorName($order->advisor_id),
            ]);
        }
    }

    public static function orderUpdated(ServiceOrder $order): void
    {
        $log = fn (string $event, array $props) => self::record($event, $order->engagement_id, $order->id, $props);

        if ($order->wasChanged('status')) {
            $log('status_changed', ['from' => $order->getOriginal('status'), 'to' => $order->status]);
        }

        if ($order->wasChanged('paid') && $order->paid) {
            $log('payment_received', []);
        }

        // Payment::refund() puts the order back to unpaid AND stamps
        // refunded_at; the stamp is what marks a refund, so an unpaid flip
        // made any other way isn't reported as one. The refund reason stays
        // on the payment itself — advisors read this row, and it's staff's note.
        if ($order->wasChanged('refunded_at') && $order->refunded_at !== null) {
            $log('payment_refunded', []);
        }

        if ($order->wasChanged('advisor_id')) {
            $log('advisor_assigned', [
                'from' => self::advisorName($order->getOriginal('advisor_id')),
                'to' => self::advisorName($order->advisor_id),
            ]);
        }

        if ($order->wasChanged('notes')) {
            $log('notes_changed', ['from' => $order->getOriginal('notes'), 'to' => $order->notes]);
        }

        if ($order->wasChanged('details')) {
            $before = (array) ($order->getOriginal('details') ?? []);
            $after = (array) ($order->details ?? []);

            if (($before['sub_status'] ?? null) !== ($after['sub_status'] ?? null)) {
                $log('sub_status_changed', ['from' => $before['sub_status'] ?? null, 'to' => $after['sub_status'] ?? null]);
            }

            if (($before['documents_required'] ?? null) !== ($after['documents_required'] ?? null)) {
                $log('documents_required_changed', [
                    'from' => $before['documents_required'] ?? 0,
                    'to' => $after['documents_required'] ?? 0,
                ]);
            }
        }
    }

    // ---- cases ---------------------------------------------------------

    public static function engagementCreated(Engagement $engagement): void
    {
        self::record('created', $engagement->id, null);

        if ($engagement->advisor_id) {
            self::record('advisor_assigned', $engagement->id, null, [
                'from' => null,
                'to' => self::advisorName($engagement->advisor_id),
            ]);
        }
    }

    public static function engagementUpdated(Engagement $engagement): void
    {
        if ($engagement->wasChanged('advisor_id')) {
            self::record('advisor_assigned', $engagement->id, null, [
                'from' => self::advisorName($engagement->getOriginal('advisor_id')),
                'to' => self::advisorName($engagement->advisor_id),
            ]);
        }

        if ($engagement->wasChanged('sla_status')) {
            self::record('sla_changed', $engagement->id, null, [
                'from' => $engagement->getOriginal('sla_status'),
                'to' => $engagement->sla_status,
            ]);
        }
    }

    // ---- documents -----------------------------------------------------

    public static function documentCreated(Document $document): void
    {
        self::document('document_uploaded', $document);
    }

    public static function documentUpdated(Document $document): void
    {
        if ($document->wasChanged('file_path')) {
            // Swapping the file resets the status to pending as a side effect;
            // that's one event ("replaced"), not two.
            self::document('document_replaced', $document);

            return;
        }

        if (! $document->wasChanged('status')) {
            return;
        }

        match ($document->status) {
            'approved' => self::document('document_approved', $document),
            'rejected' => self::document('document_rejected', $document, ['reason' => $document->rejection_reason]),
            'pending' => self::document('document_reopened', $document),
            default => null,
        };
    }

    /**
     * Anchors the row to whatever the document hangs off: a filing (and its
     * case, if any) or a case. A document attached to nothing has nowhere to
     * show, so it isn't logged.
     */
    private static function document(string $event, Document $document, array $extra = []): void
    {
        $target = $document->documentable;

        [$engagementId, $orderId] = match (true) {
            $target instanceof ServiceOrder => [$target->engagement_id, $target->id],
            $target instanceof Engagement => [$target->id, null],
            default => [null, null],
        };

        if (! $engagementId && ! $orderId) {
            return;
        }

        self::record($event, $engagementId, $orderId, array_merge([
            'document_id' => $document->id,
            'type' => $document->type,
            'filename' => $document->original_filename,
            'source' => $document->source,
        ], $extra));
    }

    private static function advisorName(mixed $advisorId): ?string
    {
        if (! $advisorId) {
            return null;
        }

        return Advisor::with('user:id,name')->find($advisorId)?->user?->name ?? "Advisor #{$advisorId}";
    }
}
