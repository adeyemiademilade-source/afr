<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;

class Advisor extends Model
{
    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference', 'user_id', 'title', 'department',
        'location', 'status', 'max_cases', 'last_seen_at',
    ];

    protected $casts = [
        'last_seen_at' => 'datetime',
    ];

    protected static function referencePrefix(): string
    {
        return 'ADV';
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function engagements(): HasMany
    {
        return $this->hasMany(Engagement::class);
    }

    /**
     * FIXED — Engagement.status was dropped (it's now a computed accessor
     * derived from serviceOrders, not a real column, so it can't be
     * filtered on directly in SQL). Engagement::scopeOpen() carries the
     * replacement query — an engagement counts as "active" if it has at
     * least one serviceOrder that isn't completed/cancelled.
     */
    public function activeEngagements(): HasMany
    {
        return $this->engagements()->open();
    }

    public function documentsReviewed(): HasMany
    {
        return $this->hasMany(Document::class, 'reviewed_by');
    }

    public function paymentsConfirmed(): HasMany
    {
        return $this->hasMany(Payment::class, 'confirmed_by');
    }

    /**
     * All orders logged against this advisor, across every service type
     * — replaces the three separate brandingOrders()/virtualAddressOrders()/
     * digitalMarketingOrders() relations that pointed at now-dropped
     * tables (see the service-order unification design doc).
     */
    public function serviceOrders(): HasMany
    {
        return $this->hasMany(ServiceOrder::class);
    }
}