<?php

use Database\Seeders\ServiceCatalogueReconcileSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

/**
 * One-off clean-up so the header Services dropdown and the admin Services /
 * Service Types screens agree. All logic lives in ServiceCatalogueReconcileSeeder
 * (re-runnable any time with `php artisan db:seed --class=ServiceCatalogueReconcileSeeder`).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('services') || ! Schema::hasTable('service_types') || ! Schema::hasTable('service_phases')) {
            return;
        }

        $seeder = new ServiceCatalogueReconcileSeeder;
        $seeder->run();

        Log::info('Service catalogue reconciled', $seeder->summary);
    }

    public function down(): void
    {
        // Intentionally empty -- nothing here can be told apart from admin edits.
    }
};
