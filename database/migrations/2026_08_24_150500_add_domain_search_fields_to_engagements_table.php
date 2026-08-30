<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Same idea as 2026_08_24_101500_add_name_search_fields_to_engagements_table
     * but for the domain-search step (Package::DOMAIN_SEARCH_SERVICE_TYPES —
     * currently just 'branding'). Both nullable and independent of
     * proposed_name/cac_name_search_id: a package needs at most one of the
     * two checks (see Package::NAME_SEARCH_ENTITY_TYPES vs
     * DOMAIN_SEARCH_SERVICE_TYPES — they don't overlap), never both.
     */
    public function up(): void
    {
        Schema::table('engagements', function (Blueprint $table) {
            $table->string('proposed_domain')->nullable()->after('cac_name_search_id');

            $table->foreignId('domain_name_search_id')
                ->nullable()
                ->after('proposed_domain')
                ->constrained('domain_name_searches')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('engagements', function (Blueprint $table) {
            $table->dropConstrainedForeignId('domain_name_search_id');
            $table->dropColumn('proposed_domain');
        });
    }
};
