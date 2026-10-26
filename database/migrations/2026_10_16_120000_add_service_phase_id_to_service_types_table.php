<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Lets an admin choose the primary category (service phase: START,
     * OPERATE, GROW, or any phase they add) a service type is listed under
     * in the header "Services" dropdown.
     *
     * Nullable + nullOnDelete: existing types keep working untouched, and a
     * type with no phase simply isn't shown in the dropdown (it is still
     * orderable from /services), exactly like a service with no group.
     */
    public function up(): void
    {
        Schema::table('service_types', function (Blueprint $table) {
            $table->foreignId('service_phase_id')
                ->nullable()
                ->after('description')
                ->constrained('service_phases')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('service_types', function (Blueprint $table) {
            $table->dropConstrainedForeignId('service_phase_id');
        });
    }
};
