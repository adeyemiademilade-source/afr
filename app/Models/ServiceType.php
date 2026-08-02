<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class ServiceType extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'name',
        'slug',
        'description',
        'intake_schema',
        'is_active',
        'sort_order',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'sort_order' => 'integer',
        'intake_schema' => 'array',
    ];

    /**
     * Services classified under this type, via services.service_type_id
     * (added in 2026_07_16_023428_add_service_type_id_to_services_table).
     */
    public function services(): HasMany
    {
        return $this->hasMany(Service::class);
    }

    /**
     * The step-by-step intake questions for this type, e.g.
     * [{ "key": "logo_type", "label": "...", "type": "select", "options": [...] }, ...].
     * Empty array (not null) when no schema has been set yet, so the
     * wizard/admin form never has to null-check this itself.
     */
    public function getIntakeQuestionsAttribute(): array
    {
        return $this->intake_schema['questions'] ?? [];
    }

    /**
     * The required documents for this type, e.g.
     * [{ "type": "brand_guidelines", "label": "...", "required": false }, ...].
     * Empty array when unset, same reasoning as above.
     */
    public function getIntakeRequiredDocumentsAttribute(): array
    {
        return $this->intake_schema['required_documents'] ?? [];
    }
}