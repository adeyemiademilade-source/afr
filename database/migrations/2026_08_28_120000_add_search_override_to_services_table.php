<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table) {
            // {"needs_domain_search": bool, "name_search_entity_type":
            // string|null} — same null-means-inherit convention as
            // intake_schema (2026_08_28_090000_add_intake_schema_to_
            // services_table): null here means "use this service's
            // ServiceType's default" (ServiceType::DOMAIN_SEARCH_TYPE_
            // SLUGS / NAME_SEARCH_ENTITY_TYPES), a non-null value fully
            // replaces it for this service only. Lets one service opt
            // into (or out of) the domain/CAC-name search step
            // independently of its type — e.g. "1 Year Free Domain"
            // under 'digital-marketing', a type that otherwise never
            // triggers either check. See Service::
            // getNeedsDomainSearchAttribute()/getNameSearchEntityTypeAttribute(),
            // which mirror Package's existing accessors of the same name.
            $table->json('search_override')->nullable()->after('intake_schema');
        });
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropColumn('search_override');
        });
    }
};
