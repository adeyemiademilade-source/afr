<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A top-level business phase in the Services nav: START, OPERATE or GROW.
 * See 2026_10_09_000000_create_service_phases_and_groups_tables.
 */
class ServicePhase extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'tagline',
        'description',
        'accent',
        'is_active',
        'sort_order',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'sort_order' => 'integer',
    ];

    public function serviceTypes(): HasMany
    {
        return $this->hasMany(ServiceType::class);
    }

    public function serviceGroups(): HasMany
    {
        return $this->hasMany(ServiceGroup::class)->orderBy('sort_order');
    }
}