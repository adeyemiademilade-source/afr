<?php

use App\Models\Service;
use Database\Seeders\ServiceCatalogueSyncSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Applies the services from DASformation-Client-Intake-Form.docx and
     * Post_Incorporation_Form.docx to an EXISTING database (new services,
     * prices, descriptions, timelines, and group filing) by running the
     * same idempotent seeder DatabaseSeeder uses.
     *
     * A fresh install has nothing to update yet -- its tables are empty when
     * migrations run -- so it is skipped here and DatabaseSeeder does it.
     */
    public function up(): void
    {
        if (! Schema::hasTable('services') || ! Schema::hasTable('service_groups')) {
            return;
        }

        if (! Service::withTrashed()->exists()) {
            return;
        }

        (new ServiceCatalogueSyncSeeder)->run();
    }

    public function down(): void
    {
        // Intentionally empty -- admin edits made since can't be told apart
        // from the seeded values.
    }
};
