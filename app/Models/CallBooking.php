<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A "Book a call" / "Speak to an advisor" request submitted from any
 * of the marketing-site CTAs (see CallBookingController::store()'s
 * doc comment for the full list). Not tied to any service or order —
 * this is purely a scheduling lead: a guest or client asking to be
 * called back, which staff turn into a real appointment by assigning
 * an advisor and a time (Admin\CallBookingController::assign()).
 */
class CallBooking extends Model
{
    use \App\Models\Concerns\FlagsAttention;

    use HasReference;

    public const STATUS_PENDING = 'pending';
    public const STATUS_ASSIGNED = 'assigned';
    public const STATUS_COMPLETED = 'completed';
    public const STATUS_CANCELLED = 'cancelled';

    public const STATUSES = [
        self::STATUS_PENDING,
        self::STATUS_ASSIGNED,
        self::STATUS_COMPLETED,
        self::STATUS_CANCELLED,
    ];

    protected $fillable = [
        'reference',
        'client_id',
        'name',
        'email',
        'phone',
        'preferred_date',
        'preferred_time',
        'topic',
        'notes',
        'status',
        'advisor_id',
        'scheduled_at',
        'assigned_by',
        'assigned_at',
    ];

    protected $casts = [
        'preferred_date' => 'date',
        'scheduled_at' => 'datetime',
        'assigned_at' => 'datetime',
    ];

    protected static function referencePrefix(): string
    {
        return 'CB';
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function advisor(): BelongsTo
    {
        return $this->belongsTo(Advisor::class);
    }

    public function assignedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_by');
    }

    public function scopeStatus(Builder $query, string $status): Builder
    {
        return $query->where('status', $status);
    }

    /** Staff "needs attention" rule — see FlagsAttention. */
    public function attentionReason(): ?string
    {
        return ($this->attributes['status'] ?? null) === self::STATUS_PENDING ? 'Needs an advisor' : null;
    }

    public function scopeNeedsAttention($query)
    {
        return $query->where('status', self::STATUS_PENDING);
    }
}
