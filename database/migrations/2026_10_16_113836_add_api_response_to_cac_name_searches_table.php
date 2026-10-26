<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Duplicate of 2026_10_16_090000_add_api_response_to_cac_name_searches_table,
     * which already adds this column. Guarded so databases that ran the earlier
     * migration (or already have the column) don't fail with "column already
     * exists", while a database that somehow lacks it still gets it.
     */
    public function up(): void
    {
        if (Schema::hasColumn('cac_name_searches', 'api_response')) {
            return;
        }

        Schema::table('cac_name_searches', function (Blueprint $table) {
            // The provider's raw reply ({ status, body }) — kept so admins can
            // see exactly what the CAC lookup returned, failures included.
            // Null on rows logged before this column existed or when the call
            // never got a response (network error, provider not configured).
            $table->json('api_response')->nullable()->after('similar');
        });
    }

    /**
     * Intentionally a no-op: the column belongs to the 090000 migration, whose
     * down() drops it. Dropping here too would fail on rollback.
     */
    public function down(): void
    {
    }
};