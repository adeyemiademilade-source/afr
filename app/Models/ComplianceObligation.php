<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;

class ComplianceObligation extends Model
{
    use \App\Models\Concerns\FlagsAttention;

    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference', 'client_id', 'engagement_id', 'service_order_id', 'type', 'due_date',
        'status', 'completed_at', 'reminder_count',
        'last_reminder_sent_at', 'notes',
    ];

    protected $casts = [
        'due_date' => 'date',
        'completed_at' => 'datetime',
        'last_reminder_sent_at' => 'datetime',
    ];

    protected static function referencePrefix(): string
    {
        return 'OBL';
    }

    /**
     * Matches the daysLeft value computed client-side in ModuleCompliance.
     * Negative means overdue.
     */
    protected function daysLeft(): Attribute
    {
        return Attribute::make(
            get: fn () => now()->startOfDay()->diffInDays($this->due_date, false),
        );
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function engagement(): BelongsTo
    {
        return $this->belongsTo(Engagement::class);
    }

    /**
     * The specific filing that generated this obligation, when there is
     * one — see ComplianceObligationGenerator, which auto-creates
     * obligations when a qualifying ServiceOrder completes. Null for
     * obligations created manually or not tied to a specific order.
     */
    public function serviceOrder(): BelongsTo
    {
        return $this->belongsTo(ServiceOrder::class);
    }

    /** Staff "needs attention" rule — see FlagsAttention. */
    public function attentionReason(): ?string
    {
        return match ($this->attributes['status'] ?? null) {
            'overdue' => 'Overdue',
            'due_soon' => 'Due soon',
            default => null,
        };
    }

    public function scopeNeedsAttention($query)
    {
        return $query->whereIn('status', ['overdue', 'due_soon']);
    }
}
