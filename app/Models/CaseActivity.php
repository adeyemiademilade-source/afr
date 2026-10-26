<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One line in the audit trail of a case or filing. Written only through
 * App\Support\CaseActivityLog (from the model observers), never edited or
 * deleted: updating or deleting a row is refused.
 *
 * `summary` is built here, once, so the advisor page and the admin pages
 * read identically.
 */
class CaseActivity extends Model
{
    public const UPDATED_AT = null;

    public const EVENTS = [
        'created',
        'status_changed',
        'advisor_assigned',
        'sla_changed',
        'notes_changed',
        'sub_status_changed',
        'documents_required_changed',
        'payment_received',
        'payment_refunded',
        'document_uploaded',
        'document_replaced',
        'document_approved',
        'document_rejected',
        'document_reopened',
        'document_requested',
        'document_request_cancelled',
        'document_request_fulfilled',
    ];

    private const STATUS_LABELS = [
        'pending_payment' => 'Awaiting payment',
        'in_progress' => 'In progress',
        'completed' => 'Completed',
        'cancelled' => 'Cancelled',
    ];

    protected $fillable = [
        'engagement_id', 'service_order_id',
        'actor_user_id', 'actor_name', 'actor_role',
        'event', 'properties',
    ];

    protected $casts = [
        'properties' => 'array',
    ];

    protected $appends = ['summary'];

    protected static function booted(): void
    {
        // An audit trail that can be rewritten isn't one.
        static::updating(fn () => false);
        static::deleting(fn () => false);
    }

    public function engagement(): BelongsTo
    {
        return $this->belongsTo(Engagement::class);
    }

    public function serviceOrder(): BelongsTo
    {
        return $this->belongsTo(ServiceOrder::class);
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_user_id');
    }

    /** "Jane Doe" / "System" — never blank. */
    public function actorLabel(): string
    {
        return $this->actor_name ?: 'System';
    }

    public function getSummaryAttribute(): string
    {
        $p = $this->properties ?? [];
        $from = $p['from'] ?? null;
        $to = $p['to'] ?? null;

        return match ($this->event) {
            'created' => $this->service_order_id ? 'Order created' : 'Case created',
            'status_changed' => sprintf('Status changed: %s → %s', $this->statusLabel($from), $this->statusLabel($to)),
            'advisor_assigned' => $to
                ? ($from ? "Advisor changed: {$from} → {$to}" : "Assigned to {$to}")
                : ($from ? "Unassigned from {$from}" : 'Advisor cleared'),
            'sla_changed' => sprintf('SLA changed: %s → %s', $from ?? '—', $to ?? '—'),
            'notes_changed' => $to === null || $to === ''
                ? 'Notes cleared'
                : ($from === null || $from === '' ? 'Notes added' : 'Notes edited'),
            'sub_status_changed' => sprintf('Sub-status changed: %s → %s', $from ?: '—', $to ?: '—'),
            'documents_required_changed' => sprintf('Documents required changed: %s → %s', $from ?? 0, $to ?? 0),
            'payment_received' => 'Payment received',
            'payment_refunded' => 'Payment refunded — marked unpaid again',
            'document_uploaded' => sprintf('Document uploaded: %s', $p['filename'] ?? ($p['type'] ?? 'file')),
            'document_replaced' => sprintf('Document replaced: %s', $p['filename'] ?? ($p['type'] ?? 'file')),
            'document_approved' => sprintf('Document approved: %s', $p['filename'] ?? ($p['type'] ?? 'file')),
            'document_rejected' => sprintf(
                'Document rejected: %s%s',
                $p['filename'] ?? ($p['type'] ?? 'file'),
                ! empty($p['reason']) ? " — {$p['reason']}" : ''
            ),
            'document_reopened' => sprintf('Document reopened: %s', $p['filename'] ?? ($p['type'] ?? 'file')),
            'document_requested' => sprintf('Document requested from client: %s', $p['label'] ?? 'document'),
            'document_request_cancelled' => sprintf('Document request cancelled: %s', $p['label'] ?? 'document'),
            'document_request_fulfilled' => sprintf('Requested document received: %s', $p['label'] ?? 'document'),
            default => str_replace('_', ' ', ucfirst($this->event)),
        };
    }

    private function statusLabel(?string $status): string
    {
        return $status === null ? '—' : (self::STATUS_LABELS[$status] ?? $status);
    }
}
