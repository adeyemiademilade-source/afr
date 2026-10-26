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
        if (! Schema::hasColumn('cac_name_search_settings', 'low_balance_threshold')) {
            Schema::table('cac_name_search_settings', function (Blueprint $table) {
                // Alert admins when a provider wallet falls to this balance (₦).
                // Null = alert only when a wallet is empty (balance <= 0).
                $table->decimal('low_balance_threshold', 12, 2)->nullable();
            });
        }

        if (! Schema::hasColumn('cac_name_search_settings', 'low_balance_alerted')) {
            Schema::table('cac_name_search_settings', function (Blueprint $table) {
                // {provider: iso timestamp} of wallets already alerted, so one dip
                // sends one alert; cleared when the balance recovers.
                $table->json('low_balance_alerted')->nullable();
            });
        }
    }

    public function down(): void
    {
        foreach (['low_balance_threshold', 'low_balance_alerted'] as $column) {
            if (Schema::hasColumn('cac_name_search_settings', $column)) {
                Schema::table('cac_name_search_settings', function (Blueprint $table) use ($column) {
                    $table->dropColumn($column);
                });
            }
        }
    }
};
