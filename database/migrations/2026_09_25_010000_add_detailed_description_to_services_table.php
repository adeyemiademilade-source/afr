<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * `services.description` is the short one-liner shown in card grids,
     * the nav dropdown, and the service-detail hero — kept short on
     * purpose so those layouts don't break. This adds a separate,
     * optional longer-form field for the service-detail page's own
     * "About this service" section, so a service can carry real detail
     * (scope, deliverables, process) without stretching the short
     * summary used everywhere else. Nullable: falls back to `description`
     * on the page when unset, same "inherit unless overridden" spirit as
     * intake_schema/search_override on this table.
     */
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->text('detailed_description')->nullable()->after('description');
        });
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropColumn('detailed_description');
        });
    }
};
