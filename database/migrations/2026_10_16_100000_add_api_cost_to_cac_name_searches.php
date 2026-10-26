<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Each column is guarded so the migration is re-runnable if one of
        // them already exists.
        if (! Schema::hasColumn('cac_name_searches', 'cost')) {
            Schema::table('cac_name_searches', function (Blueprint $table) {
                // What this one API call cost the business (₦). Filled from the
                // provider's price when the search is logged, editable per line.
                // Null = not priced. Accounting reads these as an expense.
                $table->decimal('cost', 12, 2)->nullable();
            });
        }

        if (! Schema::hasColumn('cac_name_search_settings', 'call_prices')) {
            Schema::table('cac_name_search_settings', function (Blueprint $table) {
                // Price per API call by provider, e.g. {"prembly": 50, "mono": 30}.
                $table->json('call_prices')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('cac_name_searches', 'cost')) {
            Schema::table('cac_name_searches', function (Blueprint $table) {
                $table->dropColumn('cost');
            });
        }

        if (Schema::hasColumn('cac_name_search_settings', 'call_prices')) {
            Schema::table('cac_name_search_settings', function (Blueprint $table) {
                $table->dropColumn('call_prices');
            });
        }
    }
};
