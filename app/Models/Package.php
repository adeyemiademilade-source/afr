<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;
use RuntimeException;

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
        // {"benefits": [...], "faqs": [...]} for the public package-
        // detail page — see the migration that added this column and
        // Admin\PackageController::decodeJsonField(). Same shape/
        // convention as Service::page_extras.
        'page_extras',
        'is_active',
        'is_featured',
        'sort_order',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'features' => 'array',
        'page_extras' => 'array',
        'is_active' => 'boolean',
        'is_featured' => 'boolean',
    ];

    protected $appends = [
        'computed_services_total', 'savings_amount', 'savings_percent',
        'name_search_entity_type', 'needs_domain_search',
        // A package has no per-package intake schema of its own (unlike
        // Service — see 2026_08_28_090000_add_intake_schema_to_services_table)
        // — it only ever inherits its mapped ServiceType's, via
        // resolvedServiceType()/SERVICE_TYPE_SLUGS below. This is the
        // "packages depend on their service type's intake questions"
        // half of that split; Service/ServiceType's own accessors are the
        // "individual service orders depend on each service's own
        // intake_questions" half.
        'intake_questions', 'intake_required_documents',
    ];

    /**
     * Package::service_type (snake_case) -> the entity_type slug the CAC
     * name-search endpoint understands (App\Http\Controllers\
     * CacNameSearchController::ENTITY_TYPES, hyphenated — matches the
     * frontend's ENTITY_TYPES in resources/js/pages/business-registration.tsx).
     * No entry for 'reservation' or 'tin_vat': a name reservation IS a
     * name search (nothing to check beforehand), and a TIN/VAT package
     * doesn't register a business name at all. Both the order wizard
     * (via name_search_entity_type below, to decide whether to render the
     * step) and Client\EngagementController::store() (to re-verify the
     * submitted search server-side) read this same map — keep it here so
     * the two can never drift apart.
     */
    public const NAME_SEARCH_ENTITY_TYPES = [
        'business_name' => 'business-name',
        'private_ltd' => 'private-ltd',
        'plc' => 'plc',
        'llp' => 'llp',
        'ngo_trustee' => 'ngo-trustee',
        'trademark' => 'trademark',
    ];

    /**
     * Package::service_type values that need a domain-availability check
     * (Namecheap) instead of a CAC name check — 'domain_registration'
     * (the new Domain & Hosting package, PKG-007) now, not 'branding'.
     * Deliberately disjoint from NAME_SEARCH_ENTITY_TYPES above: a
     * package needs at most one of the two checks, never both. Read by
     * both the order wizard (via needs_domain_search below) and
     * Client\EngagementController::store() (to re-verify the submitted
     * domain search server-side).
     *
     * Changed from ['branding'] when domain/hosting services were split
     * out of the 'branding' ServiceType into their own 'domain-hosting'
     * one (see ServiceType::DOMAIN_SEARCH_TYPE_SLUGS, ServiceSeeder's
     * domain-hosting block) — a pure logo/brand-identity package no
     * longer has any reason to trigger a domain-availability check, and
     * PKG-004 ("Domain & Brand Identity Kit", the one branding package
     * that used to need this) had its domain-registration line item
     * removed for the same reason (see PackageSeeder).
     */
    public const DOMAIN_SEARCH_SERVICE_TYPES = ['domain_registration'];

    /**
     * Package::service_type (snake_case enum string) -> service_types.slug
     * (kebab-case) — the two vocabularies were never unified when
     * services.service_type was replaced by service_type_id (see
     * 2026_07_16_023428_add_service_type_id_to_services_table); a package
     * still has no FK to a real ServiceType row, just this string. This
     * map is what lets a package borrow its matching ServiceType's
     * intake_schema (see intake_questions/intake_required_documents
     * below) instead of duplicating one.
     *
     * Single source of truth: this used to be duplicated as a protected
     * $serviceTypeSlugs array on Admin\PackageController purely for a
     * filter-dropdown label; that now reads from here instead so the two
     * can't drift apart. Every value here must exist as a real
     * service_types.slug (ServiceTypeSeeder) for the intake accessors
     * below to resolve to anything.
     */
    public const SERVICE_TYPE_SLUGS = [
        'business_name' => 'business-name',
        'private_ltd' => 'private-limited-company',
        'plc' => 'public-limited-company',
        'llp' => 'limited-liability-partnership',
        'ngo_trustee' => 'incorporated-trustees-ngo',
        'trademark' => 'trademark',
        'reservation' => 'name-reservation',
        'tin_vat' => 'tin-vat',
        'branding' => 'branding',
        'virtual_address' => 'virtual-address',
        'digital_marketing' => 'digital-marketing',
        // PKG-007 ("Domain & Hosting") — see DOMAIN_SEARCH_SERVICE_TYPES
        // above and ServiceTypeSeeder's 'Domain & Hosting' entry. The
        // order-wizard.tsx catalog tile for this ("Register a domain",
        // PackageCategory 'domain_registration') already existed before
        // this package did; it just had nothing to show.
        'domain_registration' => 'domain-hosting',
    ];

    /**
     * In-memory, per-request cache of ServiceType rows keyed by slug —
     * shared across every Package instance (static), so a catalog page
     * listing many packages that share a service_type (e.g. several
     * private_ltd packages) only queries ServiceType once per distinct
     * slug involved, not once per package. Package has no real FK/
     * relation to ServiceType (see SERVICE_TYPE_SLUGS above), so this
     * can't be solved with normal eager-loading (->with()) the way
     * Service::serviceType() is — this is the deliberate substitute.
     * Reset naturally between requests (a new PHP process/worker), so
     * this never goes stale across an admin edit to a ServiceType's
     * intake_schema.
     *
     * @var array<string, ServiceType|null>
     */
    protected static array $resolvedServiceTypeCache = [];

    /**
     * This package's matching ServiceType row (via SERVICE_TYPE_SLUGS),
     * or null if its service_type has no mapping or no matching slug
     * exists in service_types. Null is a valid, unsurprising outcome —
     * intake_questions/intake_required_documents below both treat "no
     * matching ServiceType" the same as "ServiceType with an empty
     * schema": an empty array, never an error.
     */
    protected function resolvedServiceType(): ?ServiceType
    {
        $slug = self::SERVICE_TYPE_SLUGS[$this->service_type] ?? null;

        if ($slug === null) {
            return null;
        }

        if (! array_key_exists($slug, self::$resolvedServiceTypeCache)) {
            self::$resolvedServiceTypeCache[$slug] = ServiceType::where('slug', $slug)->first();
        }

        return self::$resolvedServiceTypeCache[$slug];
    }

    /**
     * A package's intake questions ALWAYS come from its mapped
     * ServiceType — packages have no per-package override column the way
     * Service does (see Service::getIntakeQuestionsAttribute()). This is
     * intentional: a package is already a curated, single-purpose bundle
     * (e.g. "Private Ltd Starter"), so the one shared schema for its
     * service_type is expected to fit every package of that type, unlike
     * a ServiceType's raw service list, which can mix unrelated services
     * needing their own overrides.
     */
    public function getIntakeQuestionsAttribute(): array
    {
        return $this->resolvedServiceType()?->intake_questions ?? [];
    }

    /**
     * Same reasoning as getIntakeQuestionsAttribute() above, for required
     * documents.
     */
    public function getIntakeRequiredDocumentsAttribute(): array
    {
        return $this->resolvedServiceType()?->intake_required_documents ?? [];
    }

    protected static function referencePrefix(): string
    {
        return 'PKG';
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    /**
     * Service-type slugs of the CAC registrations (business name, private ltd,
     * PLC, LLP, trustees, trademark) — the services whose purchase gives a
     * visitor a fresh set of free name searches. See App\Support\NameSearchQuota.
     *
     * @return string[]
     */
    public static function nameRegistrationServiceTypeSlugs(): array
    {
        $types = array_flip(array_keys(self::NAME_SEARCH_ENTITY_TYPES));

        return array_values(array_intersect_key(self::SERVICE_TYPE_SLUGS, $types));
    }

    /**
     * Packages that include a CAC registration: either the package IS one of
     * those types, or it bundles a service of one of those types.
     */
    public function scopeIncludingNameRegistration(Builder $query): Builder
    {
        $types = array_keys(self::NAME_SEARCH_ENTITY_TYPES);
        $slugs = self::nameRegistrationServiceTypeSlugs();

        return $query->where(function (Builder $q) use ($types, $slugs) {
            $q->whereIn('service_type', $types)
                ->orWhereHas('services', fn ($s) => $s->whereHas('serviceType', fn ($t) => $t->whereIn('slug', $slugs)));
        });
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
     *
     * A package's own `price` is never null (see the client order flow's
     * "never on packages" assumption in New.tsx / Service::hasFixedPrice()),
     * so every service bundled into one must resolve to a real number here
     * too. A service with no fixed price (price === null — "quote after
     * assessment", see ServiceSeeder) can only be attached via a pivot
     * `price_override`; without one, silently falling back to null (and
     * PHP coercing null * quantity to 0) would understate this total and
     * the "you save ₦X" figure it feeds — so this fails loudly instead,
     * the same way PaystackService/SmsManager throw on other bad states.
     */
    public function getComputedServicesTotalAttribute(): float
    {
        return $this->services->sum(function (Service $service) {
            $unitPrice = $service->pivot->price_override ?? $service->price;

            if ($unitPrice === null) {
                throw new RuntimeException(
                    "Package [{$this->reference}] includes service [{$service->slug}], which has no fixed ".
                    'price and no pivot price_override — set one or the other before attaching it to a package.'
                );
            }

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
     * Null for packages whose service_type has no CAC name-search
     * equivalent (reservation, tin_vat) — the order wizard uses null here
     * to skip the name-search step entirely for those packages.
     */
    public function getNameSearchEntityTypeAttribute(): ?string
    {
        return self::NAME_SEARCH_ENTITY_TYPES[$this->service_type] ?? null;
    }

    /**
     * True for packages whose service_type needs a domain-availability
     * check instead of a CAC name check — the order wizard uses this to
     * decide which name-search step (if either) to render.
     */
    public function getNeedsDomainSearchAttribute(): bool
    {
        return in_array($this->service_type, self::DOMAIN_SEARCH_SERVICE_TYPES, true);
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