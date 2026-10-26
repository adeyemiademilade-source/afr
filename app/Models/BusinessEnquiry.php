<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A general enquiry submitted from the "Tell us about your business"
 * form on /contacts (contacts.tsx) — open-ended, unlike QuoteRequest
 * (a-la-carte service pricing) or CallBooking (a scheduled call). Staff
 * triage it the same way (Admin\BusinessEnquiryController): a status
 * lifecycle plus an assigned handler. This table is only ever written
 * by the public BusinessEnquiryController — nothing is provisioned
 * automatically.
 */
class BusinessEnquiry extends Model
{
    use \App\Models\Concerns\FlagsAttention;

    use HasReference;

    public const STATUS_PENDING = 'pending';
    public const STATUS_CONTACTED = 'contacted';
    public const STATUS_CONVERTED = 'converted';
    public const STATUS_CLOSED = 'closed';

    public const STATUSES = [
        self::STATUS_PENDING,
        self::STATUS_CONTACTED,
        self::STATUS_CONVERTED,
        self::STATUS_CLOSED,
    ];

    protected $fillable = [
        'reference',
        'first_name',
        'last_name',
        'email',
        'phone',
        'company',
        'enquiry_type',
        'message',
        'status',
        'handled_by',
    ];

    protected static function referencePrefix(): string
    {
        return 'BE';
    }

    public function handledBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'handled_by');
    }

    public function scopeStatus(Builder $query, string $status): Builder
    {
        return $query->where('status', $status);
    }

    public function getNameAttribute(): string
    {
        return trim("{$this->first_name} {$this->last_name}");
    }

    /** Staff "needs attention" rule — see FlagsAttention. */
    public function attentionReason(): ?string
    {
        return ($this->attributes['status'] ?? null) === self::STATUS_PENDING ? 'New enquiry' : null;
    }

    public function scopeNeedsAttention($query)
    {
        return $query->where('status', self::STATUS_PENDING);
    }
}
