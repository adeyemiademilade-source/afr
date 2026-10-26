<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A group of services inside a phase (e.g. "Company Formation" under
 * START). Deliberately separate from ServiceType, which drives intake
 * questions and name/domain search behaviour.
 */
class ServiceGroup extends Model
{
    protected $fillable = [
        'service_phase_id',
        'name',
        'slug',
        'description',
        'is_active',
        'sort_order',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'sort_order' => 'integer',
    ];

    public function servicePhase(): BelongsTo
    {
        return $this->belongsTo(ServicePhase::class);
    }

    public function services(): HasMany
    {
        return $this->hasMany(Service::class)->orderBy('group_sort_order');
    }
}