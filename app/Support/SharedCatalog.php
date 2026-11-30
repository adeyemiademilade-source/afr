<?php

namespace App\Support;

use App\Http\Controllers\PackagesPageController;
use App\Models\Package;
use App\Models\Page;
use App\Models\PageSection;
use App\Models\Service;
use App\Models\ServiceGroup;
use App\Models\ServicePhase;
use App\Models\ServiceType;
use Illuminate\Support\Facades\Cache;

/**
 * Cached copies of the public catalog and the site-wide page sections that
 * HandleInertiaRequests shares with EVERY non-admin page.
 *
 * Why: those props used to be rebuilt from the database on every single
 * navigation — ~15 queries (packages + their services, all ~75 services with
 * their type / group / phase, and the header, footer and checkout-copy pages
 * with their sections) before the page's own controller even ran. The data
 * changes only when an admin edits it, so it is cached and flushed:
 *
 *  - immediately, by the model events registered in registerInvalidation()
 *    (called from AppServiceProvider) and by Admin\PackageServiceController
 *    after it edits the package_service pivot (pivot writes fire no model
 *    event);
 *  - otherwise by the TTL below, which also covers writes that bypass Eloquent
 *    (seeders using DB::table, raw updates).
 *
 * Values are stored as plain arrays (Collection::toArray()), which is exactly
 * what Inertia serialises a Collection to, so the browser receives the same
 * JSON as before.
 */
class SharedCatalog
{
    private const TTL_SECONDS = 300;

    private const KEY_PACKAGES = 'shared-catalog:packages';

    private const KEY_SERVICES = 'shared-catalog:services:v2';

    private const KEY_NAV_TYPES = 'shared-catalog:nav-types:v1';

    private const PAGE_SLUGS = ['site-header', 'site-footer', 'site-checkout'];

    public static function packages(): array
    {
        return self::remember(self::KEY_PACKAGES, fn () => PackagesPageController::activePackages()->toArray());
    }

    public static function services(): array
    {
        return self::remember(self::KEY_SERVICES, fn () => PackagesPageController::activeServices()->toArray());
    }

    /**
     * Active service types placed under an active primary category that have
     * no active services yet. The header Services dropdown is built from the
     * services list (buildPhases), so without these a type created in
     * Admin > Service Types would stay invisible until its first service was
     * added. Types that already have services are listed through them.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function navTypes(): array
    {
        return self::remember(self::KEY_NAV_TYPES, function () {
            return ServiceType::query()
                ->where('is_active', true)
                ->whereNotNull('service_phase_id')
                ->whereHas('servicePhase', fn ($q) => $q->where('is_active', true))
                ->whereDoesntHave('services', fn ($q) => $q->where('is_active', true))
                ->with('servicePhase:id,name,slug,tagline,description,accent,sort_order,is_active')
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'name', 'slug', 'sort_order', 'service_phase_id'])
                ->map(fn (ServiceType $type) => [
                    'id' => $type->id,
                    'name' => $type->name,
                    'slug' => $type->slug,
                    'sort_order' => $type->sort_order,
                    'service_phase' => $type->servicePhase?->only(['id', 'name', 'slug', 'tagline', 'description', 'accent', 'sort_order', 'is_active']),
                ])
                ->values()
                ->all();
        });
    }

    /** Sections of a published page, keyed like Page::sectionsForRender(); [] when the page is missing or unpublished. */
    public static function pageSections(string $slug): array
    {
        return self::remember(
            self::pageKey($slug),
            fn () => Page::where('slug', $slug)->where('is_published', true)->first()?->sectionsForRender() ?? [],
        );
    }

    public static function flush(): void
    {
        Cache::forget(self::KEY_PACKAGES);
        Cache::forget(self::KEY_SERVICES);
        Cache::forget(self::KEY_NAV_TYPES);

        foreach (self::PAGE_SLUGS as $slug) {
            Cache::forget(self::pageKey($slug));
        }
    }

    /** Flush whenever anything the cached data is built from is saved or deleted. */
    public static function registerInvalidation(): void
    {
        foreach ([Service::class, Package::class, ServiceType::class, ServiceGroup::class, ServicePhase::class, Page::class, PageSection::class] as $model) {
            $model::saved(fn () => self::flush());
            $model::deleted(fn () => self::flush());
        }
    }

    /**
     * Cache::remember() for an array, stored as base64 text.
     *
     * The catalog contains non-ASCII text (the Naira sign, en dashes, ...) and
     * the default cache store is the database. A PostgreSQL connection whose
     * client encoding is not UTF-8 (e.g. WIN1252) rejects that text with
     * "character with byte sequence 0xe2 0x82 0xa6 ... has no equivalent in
     * encoding" — so the cached value is kept pure ASCII and never depends on
     * the connection's encoding or the cache driver.
     */
    private static function remember(string $key, \Closure $build): array
    {
        $encoded = Cache::remember($key, self::TTL_SECONDS, fn () => base64_encode(serialize($build())));

        $value = is_string($encoded) ? @unserialize(base64_decode($encoded, true) ?: '', ['allowed_classes' => false]) : false;

        // Unreadable entry (old format, corrupted): rebuild rather than fail the request.
        if (! is_array($value)) {
            $value = $build();
            Cache::put($key, base64_encode(serialize($value)), self::TTL_SECONDS);
        }

        return $value;
    }

    private static function pageKey(string $slug): string
    {
        return "shared-catalog:page:{$slug}";
    }
}
