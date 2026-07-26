<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Service extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'reference',
        'service_type_id',
        'name',
        'slug',
        'description',
        'price',
        'is_active',
        'sort_order',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'is_active' => 'boolean',
        'sort_order' => 'integer',
    ];

    /**
     * The lookup-table service type this service belongs to (services.service_type_id).
     * Replaces the old standalone `service_type` enum column, dropped in
     * 2026_07_16_023428_add_service_type_id_to_services_table.
     */
    public function serviceType(): BelongsTo
    {
        return $this->belongsTo(ServiceType::class);
    }

    /**
     * Packages this service is bundled into, via package_service. Pivot
     * carries price_override (null = use this service's own `price`),
     * quantity, and display sort_order for that package's feature list.
     */
    public function packages(): BelongsToMany
    {
        return $this->belongsToMany(Package::class)
            ->withPivot(['price_override', 'quantity', 'sort_order'])
            ->withTimestamps();
    }
}