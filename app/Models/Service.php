<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Service extends Model
{
    /**
     * The standalone "domain only" service (no hosting bundle). Its price
     * depends on the extension, so services.price is null; the price
     * comes from the visitor's domain availability check instead (see
     * SessionCart / Client\CartController::checkout()). Also referenced
     * by slug in service-detail.tsx and domain-search-block.jsx.
     */
    public const DOMAIN_ONLY_SLUG = 'domain-name-registration';

    use SoftDeletes;

    protected $fillable = [
        'reference',
        'service_type_id',
        'service_group_id',
        'name',
        'slug',
        'icon',
        'description',
        'detailed_description',
        'page_extras',
        'price',
        'intake_schema',
        'search_override',
        'is_active',
        'sort_order',
        'group_sort_order',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'intake_schema' => 'array',
        'search_override' => 'array',
        'page_extras' => 'array',
        'is_active' => 'boolean',
        'sort_order' => 'integer',
        'group_sort_order' => 'integer',
    ];

    /**
     * Without this, getIntakeQuestionsAttribute()/
     * getIntakeRequiredDocumentsAttribute()/getNeedsDomainSearchAttribute()/
     * getNameSearchEntityTypeAttribute() below are accessors only —
     * Eloquent won't include them when the model serializes to JSON
     * unless explicitly appended. The order wizard depends on all four
     * being present on every service payload it receives (see
     * OrderWizardController::create()) — the last two are what let
     * resolveSearchKind() in order-wizard.tsx treat a service exactly
     * like a package (both just read needs_domain_search/
     * name_search_entity_type off the item), no track-specific branching
     * needed.
     */
    protected $appends = [
        'intake_questions', 'intake_required_documents',
        'needs_domain_search', 'name_search_entity_type',
    ];

    /**
     * False when this service's price can't be shown up front (e.g. it
     * depends on an assessment carried out during the job) — `price` is
     * null in that case. Client/admin UI should show quote-pending
     * messaging instead of a figure wherever this is false.
     */
    public function hasFixedPrice(): bool
    {
        return ! is_null($this->price);
    }

    /**
     * What this service costs as a line of a package (call on a service
     * loaded through Package::services(), so ->pivot is present):
     * (price_override ?? price) x quantity.
     *
     * Null — "awaiting quote" — when neither the pivot override nor the
     * service's own price is set. It must NOT collapse to 0: a null price
     * times a quantity evaluates to 0 in PHP, and OrderPaymentState only
     * treats a null amount as awaiting a quote, so a 0 would be charged
     * as free and marked paid. An explicit price_override of 0 is a
     * genuinely free line and stays 0.
     */
    public function packageLineAmount(): int|float|string|null
    {
        $unitPrice = $this->pivot->price_override ?? $this->price;

        if ($unitPrice === null) {
            return null;
        }

        return $unitPrice * $this->pivot->quantity;
    }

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
     * The nav group this service is listed under in the Services dropdown
     * (START / OPERATE / GROW -> group -> service). Independent of
     * serviceType() above, which drives intake and search behaviour.
     */
    public function serviceGroup(): BelongsTo
    {
        return $this->belongsTo(ServiceGroup::class);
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

    /**
     * This service's own intake questions if it has an override (see
     * 2026_08_28_090000_add_intake_schema_to_services_table), otherwise
     * its ServiceType's — same "empty array, not null" convention as
     * ServiceType::getIntakeQuestionsAttribute(), so the wizard never has
     * to null-check either source.
     *
     * intake_schema === null means "no override" (inherit the type's
     * schema); intake_schema !== null means "use this, exactly as
     * stored" — a service can deliberately override to {"questions": []}
     * to mean "no questions at all" even though its type has some. This
     * accessor doesn't eager-load serviceType itself — callers must
     * (OrderWizardController::create() already does via
     * ->with('serviceType:id,name,slug,intake_schema')), or this falls
     * back via a lazy-load per row instead of the intended eager one.
     */
    public function getIntakeQuestionsAttribute(): array
    {
        if ($this->intake_schema !== null) {
            return $this->intake_schema['questions'] ?? [];
        }

        return $this->serviceType?->intake_questions ?? [];
    }

    /**
     * Same override-or-inherit logic as getIntakeQuestionsAttribute()
     * above, for required documents.
     */
    public function getIntakeRequiredDocumentsAttribute(): array
    {
        if ($this->intake_schema !== null) {
            return $this->intake_schema['required_documents'] ?? [];
        }

        return $this->serviceType?->intake_required_documents ?? [];
    }

    /**
     * True if this service should get the domain-availability check
     * (Namecheap) instead of a CAC name check — mirrors Package::
     * getNeedsDomainSearchAttribute() in both name and contract, so the
     * frontend's resolveSearchKind() can treat a service and a package
     * identically.
     *
     * search_override === null means "no override" (use this service's
     * ServiceType's default, ServiceType::DOMAIN_SEARCH_TYPE_SLUGS);
     * search_override !== null means "use this, exactly as stored" — a
     * service can override to {"needs_domain_search": true} to force the
     * domain-search step regardless of its type (e.g. "1 Year Free
     * Domain" under 'digital-marketing', a type that otherwise never
     * triggers either check), or to {"needs_domain_search": false} to
     * force it OFF even under 'branding'. Same eager-load requirement as
     * getIntakeQuestionsAttribute() above.
     */
    public function getNeedsDomainSearchAttribute(): bool
    {
        if ($this->search_override !== null) {
            return (bool) ($this->search_override['needs_domain_search'] ?? false);
        }

        $slug = $this->serviceType?->slug;

        return $slug ? in_array($slug, ServiceType::DOMAIN_SEARCH_TYPE_SLUGS, true) : false;
    }

    /**
     * The CacNameSearchController entity_type this service's CAC check
     * runs against, or null if it doesn't need one — mirrors Package::
     * getNameSearchEntityTypeAttribute() in both name and contract.
     *
     * Same override-or-inherit convention as getNeedsDomainSearchAttribute()
     * above, via the same search_override column — a domain-search
     * override there always wins here too (a service needs at most one
     * of the two checks, never both, same rule ServiceType::
     * DOMAIN_SEARCH_TYPE_SLUGS/NAME_SEARCH_ENTITY_TYPES already enforces
     * by being disjoint at the type level).
     */
    public function getNameSearchEntityTypeAttribute(): ?string
    {
        if ($this->search_override !== null) {
            if ($this->search_override['needs_domain_search'] ?? false) {
                return null;
            }

            return $this->search_override['name_search_entity_type'] ?? null;
        }

        $slug = $this->serviceType?->slug;

        return $slug ? (ServiceType::NAME_SEARCH_ENTITY_TYPES[$slug] ?? null) : null;
    }
}