<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Namecheap's domains.check only ever returns a premium-domain price
     * in USD — there's no per-request currency parameter. Everywhere
     * else on the platform (Paystack, DomainTldPrice, the amount shown
     * to a client) is Naira, so a premium price needs converting before
     * it's shown or stored anywhere a client sees it. Rather than hitting
     * a live FX API on every domain check (another external dependency,
     * another failure mode for a number that already changes slowly
     * enough to just update by hand), this is one admin-editable rate —
     * same "no deploy needed" pattern as 'driver' on this same table.
     */
    public function up(): void
    {
        Schema::table('domain_name_search_settings', function (Blueprint $table) {
            $table->decimal('usd_to_ngn_rate', 10, 2)->default(1500)->after('driver');
        });
    }

    public function down(): void
    {
        Schema::table('domain_name_search_settings', function (Blueprint $table) {
            $table->dropColumn('usd_to_ngn_rate');
        });
    }
};
