<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;

class Package extends Model
{
    use HasFactory, HasReference, SoftDeletes;

    protected $fillable = [
        'reference',
        'service_type',
        'name',
        'tagline',
        'slug',
        'description',
        'photo_url',
        'price',
        'billing_cycle',
        'turnaround_estimate',
        'features',
        'is_active',
        'is_featured',
        'sort_order',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'features' => 'array',
        'is_active' => 'boolean',
        'is_featured' => 'boolean',
    ];

    protected $appends = ['computed_services_total', 'savings_amount', 'savings_percent'];

    protected static function referencePrefix(): string
    {
        return 'PKG';
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function scopeOfType(Builder $query, string $serviceType): Builder
    {
        return $query->where('service_type', $serviceType);
    }

    public function engagements(): HasMany
    {
        return $this->hasMany(Engagement::class);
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

    public function services(): BelongsToMany
    {
        return $this->belongsToMany(Service::class)
            ->withPivot(['price_override', 'quantity', 'sort_order'])
            ->withTimestamps()
            ->orderByPivot('sort_order');
    }

    /**
     * Sum of what the included services would cost individually
     * (price_override if set, otherwise the service's own price),
     * useful for showing "you save ₦X" against the package's flat price.
     */
    public function getComputedServicesTotalAttribute(): float
    {
        return $this->services->sum(function (Service $service) {
            $unitPrice = $service->pivot->price_override ?? $service->price;

            return $unitPrice * $service->pivot->quantity;
        });
    }

    /**
     * How much cheaper the bundle is than buying each service separately.
     * Zero (never negative) in case a package is priced above its total.
     */
    public function getSavingsAmountAttribute(): float
    {
        return max(0, $this->computed_services_total - (float) $this->price);
    }

    /**
     * Savings expressed as a percentage of the pre-discount total.
     */
    public function getSavingsPercentAttribute(): float
    {
        if ($this->computed_services_total <= 0) {
            return 0;
        }

        return round(($this->savings_amount / $this->computed_services_total) * 100);
    }
}