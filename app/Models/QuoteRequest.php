<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A custom-quote request submitted from the "Services marketplace"
 * section of /packages — one or more a-la-carte services a
 * guest/client is interested in, plus whatever they filled in against
 * each service's own intake_questions. See the migration's doc
 * comment for why `services` is a plain JSON snapshot rather than a
 * normalised pivot.
 */
class QuoteRequest extends Model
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
        'client_id',
        'name',
        'email',
        'phone',
        'services',
        'notes',
        'status',
        'handled_by',
    ];

    protected $casts = [
        'services' => 'array',
    ];

    protected static function referencePrefix(): string
    {
        return 'QR';
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function handledBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'handled_by');
    }

    /** Invoices staff have raised against this request (newest first where it matters — see the admin index). */
    public function invoices(): HasMany
    {
        return $this->hasMany(QuoteInvoice::class);
    }

    public function scopeStatus(Builder $query, string $status): Builder
    {
        return $query->where('status', $status);
    }

    /**
     * How many distinct services were bundled into this one request —
     * reads straight off the `services` JSON snapshot, no extra query.
     */
    public function getServiceCountAttribute(): int
    {
        return count($this->services ?? []);
    }

    /** Staff "needs attention" rule — see FlagsAttention. */
    public function attentionReason(): ?string
    {
        return ($this->attributes['status'] ?? null) === self::STATUS_PENDING ? 'New request' : null;
    }

    public function scopeNeedsAttention($query)
    {
        return $query->where('status', self::STATUS_PENDING);
    }
}
