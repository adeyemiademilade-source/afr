<?php

namespace App\Providers;

use App\Contracts\CacNameSearchProvider;
use App\Models\CacNameSearchSetting;
use App\Services\InterswitchService;
use App\Services\MonoService;
use App\Services\PremblyService;
use App\Services\VasPremiumService;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\ServiceProvider;
use Throwable;

class CacNameSearchServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(CacNameSearchProvider::class, function ($app) {
            return match ($this->activeDriver()) {
                'mono' => $app->make(MonoService::class),
                'interswitch' => $app->make(InterswitchService::class),
                'vas_premium' => $app->make(VasPremiumService::class),
                default => $app->make(PremblyService::class),
            };
        });
    }

    /**
     * Reads the admin-toggleable driver from cac_name_search_settings.
     * Falls back to the .env default (services.cac_name_search.driver) if
     * the table isn't migrated yet — e.g. during the first `artisan
     * migrate` run itself, before this table exists — rather than
     * throwing and breaking every other route in the app.
     */
    private function activeDriver(): string
    {
        try {
            return CacNameSearchSetting::current()->driver;
        } catch (Throwable $e) {
            Log::warning('Could not read cac_name_search_settings, falling back to env default', [
                'message' => $e->getMessage(),
            ]);

            return config('services.cac_name_search.driver', 'prembly');
        }
    }
}