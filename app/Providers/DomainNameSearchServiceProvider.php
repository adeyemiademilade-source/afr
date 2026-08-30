<?php

namespace App\Providers;

use App\Contracts\DomainNameSearchProvider;
use App\Models\DomainNameSearchSetting;
use App\Services\CombinedDomainNameSearchService;
use App\Services\NamecheapService;
use App\Services\SmartWebService;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\ServiceProvider;
use Throwable;

/**
 * Resolves the active domain-search driver from domain_name_search_settings
 * (admin-toggleable, see Admin\DomainNameSearchController::updateProvider) —
 * mirrors CacNameSearchServiceProvider's pattern exactly.
 *
 *  - 'namecheap' — Namecheap only, regardless of TLD (a .ng domain will
 *    just come back unsupported/not-available from Namecheap).
 *  - 'smartweb'  — SmartWeb (NiRA WHOIS) only, regardless of TLD.
 *  - 'both'      — CombinedDomainNameSearchService auto-routes each search
 *    to whichever of the two actually covers that TLD.
 */
class DomainNameSearchServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(DomainNameSearchProvider::class, function ($app) {
            return match ($this->activeDriver()) {
                'namecheap' => $app->make(NamecheapService::class),
                'smartweb' => $app->make(SmartWebService::class),
                default => $app->make(CombinedDomainNameSearchService::class),
            };
        });
    }

    /**
     * Falls back to the .env default (services.domain_name_search.driver)
     * if domain_name_search_settings isn't migrated yet — e.g. during the
     * first `artisan migrate` run itself — rather than throwing and
     * breaking every other route in the app.
     */
    private function activeDriver(): string
    {
        try {
            return DomainNameSearchSetting::current()->driver;
        } catch (Throwable $e) {
            Log::warning('Could not read domain_name_search_settings, falling back to env default', [
                'message' => $e->getMessage(),
            ]);

            return config('services.domain_name_search.driver', 'both');
        }
    }
}
