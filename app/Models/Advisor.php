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

    public function activeEngagements(): HasMany
    {
        return $this->engagements()->whereNotIn('status', ['completed', 'cancelled']);
    }

    public function documentsReviewed(): HasMany
    {
        return $this->hasMany(Document::class, 'reviewed_by');
    }

    public function paymentsConfirmed(): HasMany
    {
        return $this->hasMany(Payment::class, 'confirmed_by');
    }

    public function brandingOrders(): HasMany
    {
        return $this->hasMany(BrandingOrder::class);
    }

    public function virtualAddressOrders(): HasMany
    {
        return $this->hasMany(VirtualAddressOrder::class);
    }

    public function digitalMarketingOrders(): HasMany
    {
        return $this->hasMany(DigitalMarketingOrder::class);
    }
}