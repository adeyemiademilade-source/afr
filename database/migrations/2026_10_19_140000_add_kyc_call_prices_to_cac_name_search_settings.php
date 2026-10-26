<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('cac_name_search_settings') && ! Schema::hasColumn('cac_name_search_settings', 'kyc_call_prices')) {
            Schema::table('cac_name_search_settings', function (Blueprint $table) {
                // Price per successful Interswitch call by lookup type, e.g. {"bvn": 50, "nin": 40}.
                $table->json('kyc_call_prices')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('cac_name_search_settings', 'kyc_call_prices')) {
            Schema::table('cac_name_search_settings', function (Blueprint $table) {
                $table->dropColumn('kyc_call_prices');
            });
        }
    }
};
