<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class ServiceType extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'name',
        'slug',
        'description',
        'service_phase_id',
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
     * Without this, getIntakeQuestionsAttribute()/
     * getIntakeRequiredDocumentsAttribute() below are accessors only —
     * Eloquent won't include them when the model serializes to JSON
     * unless explicitly appended. New.tsx's wizard depends on both
     * being present on every service_type payload it receives.
     */
    protected $appends = ['intake_questions', 'intake_required_documents'];

    /**
     * The primary category (START / OPERATE / GROW, or an admin-created
     * phase) this type is listed under in the header Services dropdown.
     */
    public function servicePhase(): BelongsTo
    {
        return $this->belongsTo(ServicePhase::class);
    }

    /**
     * Services classified under this type, via services.service_type_id
     * (added in 2026_07_16_023428_add_service_type_id_to_services_table).
     */
    public function services(): HasMany
    {
        return $this->hasMany(Service::class);
    }

    /**
     * ServiceType.slug -> the CacNameSearchController entity_type its
     * services' "check availability" step should search against, by
     * default (a service can override this — see Service::search_override
     * / getNameSearchEntityTypeAttribute()). Mirrors Package::
     * NAME_SEARCH_ENTITY_TYPES, but keyed by these slugs, which aren't
     * identical to Package::service_type's enum strings (e.g.
     * 'private-limited-company' here vs 'private_ltd' there) — ported
     * from order-wizard.tsx's SERVICE_NAME_SEARCH_ENTITY_TYPES (that
     * copy is now dead code; this is the one source of truth both the
     * backend and frontend read from, via Service's appended attributes).
     * No entry for 'reservation'/'name-reservation' as its own concept —
     * it defaults to the business-name check, same as the frontend copy
     * did.
     */
    public const NAME_SEARCH_ENTITY_TYPES = [
        'business-name' => 'business-name',
        'private-limited-company' => 'private-ltd',
        'public-limited-company' => 'plc',
        'limited-liability-partnership' => 'llp',
        'incorporated-trustees-ngo' => 'ngo-trustee',
        'trademark' => 'trademark',
        'name-reservation' => 'business-name',
    ];

    /**
     * ServiceType.slug values whose services get the domain-availability
     * check by default instead of a CAC name check — deliberately
     * disjoint from NAME_SEARCH_ENTITY_TYPES above, same "at most one of
     * the two, never both" rule as Package::DOMAIN_SEARCH_SERVICE_TYPES.
     * Ported from order-wizard.tsx's SERVICE_DOMAIN_SEARCH_TYPE_SLUGS —
     * see that constant's note above.
     *
     * 'domain-hosting', not 'branding': domain-related services (Domain
     * Name Registration, Website Development, ...) were moved out of
     * 'branding' into their own type specifically so a logo/brand-
     * identity order no longer defaults to needing a domain check, and a
     * domain/hosting order no longer defaults to logo/brand-personality
     * intake questions (see 'domain-hosting' in ServiceTypeSeeder and its
     * schema in ServiceTypeIntakeSchemaSeeder). A service within
     * 'domain-hosting' that already asks its own inline domain-status
     * question (e.g. 'standard-web-hosting') opts back out with a
     * search_override — see ServiceIntakeSchemaOverridesSeeder.
     */
    public const DOMAIN_SEARCH_TYPE_SLUGS = ['domain-hosting'];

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