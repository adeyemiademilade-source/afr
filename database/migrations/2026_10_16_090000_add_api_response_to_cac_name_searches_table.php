<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Guarded: skip if the column is already there (e.g. added by hand or
        // by an earlier run of this change), so the migration is re-runnable.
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

    public function down(): void
    {
        if (! Schema::hasColumn('cac_name_searches', 'api_response')) {
            return;
        }

        Schema::table('cac_name_searches', function (Blueprint $table) {
            $table->dropColumn('api_response');
        });
    }
};
