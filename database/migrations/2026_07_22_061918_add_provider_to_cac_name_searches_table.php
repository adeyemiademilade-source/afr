<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cac_name_searches', function (Blueprint $table) {
            // Which API actually handled this search — lets you compare
            // Prembly vs Mono results/reliability while switching between
            // them via services.cac_name_search.driver. Nullable so
            // existing rows (searched before this column existed) don't
            // need backfilling.
            $table->string('provider')->nullable()->after('succeeded');
        });
    }

    public function down(): void
    {
        Schema::table('cac_name_searches', function (Blueprint $table) {
            $table->dropColumn('provider');
        });
    }
};