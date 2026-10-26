<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Adds the START / OPERATE / GROW navigation layer from
     * DASformation_Services_Business_Phases.docx WITHOUT touching
     * service_types: service_types carry behaviour (CAC name-search entity
     * mapping, domain-search defaults, intake questions/required documents)
     * keyed on their slugs, so they can't be re-cut to match the document's
     * groupings. Instead:
     *
     *   service_phases  (START, OPERATE, GROW)
     *     -> service_groups  (Company Formation, Tax & Regulatory ...)
     *          -> services.service_group_id
     *
     * Everything is nullable/additive — no ->change() on existing columns.
     */
    public function up(): void
    {
        Schema::create('service_phases', function (Blueprint $table) {
            $table->id();
            $table->string('name');                       // "START"
            $table->string('slug')->unique();             // "start"
            $table->string('tagline')->nullable();        // "Forming & Setting Up the Business"
            $table->text('description')->nullable();      // short blurb shown under the row heading
            $table->string('accent', 9)->nullable();      // hex, e.g. #1F7A4D
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('service_groups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_phase_id')
                ->constrained('service_phases')
                ->cascadeOnDelete();
            $table->string('name');                       // "Company Formation"
            $table->string('slug')->unique();             // "company-formation"
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['service_phase_id', 'is_active', 'sort_order']);
        });

        Schema::table('services', function (Blueprint $table) {
            $table->foreignId('service_group_id')
                ->nullable()
                ->after('service_type_id')
                ->constrained('service_groups')
                ->nullOnDelete();

            // Order of this service inside its group in the nav dropdown —
            // separate from services.sort_order so re-ordering the dropdown
            // can't reshuffle the /services page.
            $table->unsignedInteger('group_sort_order')->default(0)->after('sort_order');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropConstrainedForeignId('service_group_id');
            $table->dropColumn('group_sort_order');
        });

        Schema::dropIfExists('service_groups');
        Schema::dropIfExists('service_phases');
    }
};