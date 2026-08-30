<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Captures the name the client actually confirmed via the CAC
     * name-search step in the order wizard, plus a pointer back to the
     * cac_name_searches row that proved it was available at submit time.
     * Both nullable — reservation/tin_vat packages don't map to a CAC
     * entity type (see EngagementController::NAME_SEARCH_ENTITY_TYPES)
     * and skip the step entirely, so those engagements keep both null.
     */
    public function up(): void
    {
        Schema::table('engagements', function (Blueprint $table) {
            $table->string('proposed_name')->nullable()->after('package_id');

            $table->foreignId('cac_name_search_id')
                ->nullable()
                ->after('proposed_name')
                ->constrained('cac_name_searches')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('engagements', function (Blueprint $table) {
            $table->dropConstrainedForeignId('cac_name_search_id');
            $table->dropColumn('proposed_name');
        });
    }
};
