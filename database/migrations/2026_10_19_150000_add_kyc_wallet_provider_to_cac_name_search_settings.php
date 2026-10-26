<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('cac_name_search_settings') && ! Schema::hasColumn('cac_name_search_settings', 'kyc_wallet_provider')) {
            Schema::table('cac_name_search_settings', function (Blueprint $table) {
                // Which prepaid provider wallet BVN/NIN calls draw from. Null = interswitch.
                $table->string('kyc_wallet_provider')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('cac_name_search_settings', 'kyc_wallet_provider')) {
            Schema::table('cac_name_search_settings', function (Blueprint $table) {
                $table->dropColumn('kyc_wallet_provider');
            });
        }
    }
};
