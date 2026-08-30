<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table) {
            // Same { "questions": [...], "required_documents": [...] }
            // shape as service_types.intake_schema (see
            // 2026_07_31_121803_add_intake_schema_to_service_types_table),
            // but per-Service and OPTIONAL: null (the default) means
            // "inherit this service's ServiceType schema unchanged" —
            // Service::getIntakeQuestionsAttribute()/
            // getIntakeRequiredDocumentsAttribute() fall back to
            // serviceType->intake_questions/intake_required_documents in
            // that case. A non-null value here — even {"questions": [],
            // "required_documents": []} — fully replaces the type's
            // schema for this service only; it's an override, not a
            // merge. This exists because a ServiceType can (and often
            // does) hold services with very different intake needs — a
            // single shared schema doesn't fit all of them (e.g.
            // 'branding' mixing Logo Design with Domain Name
            // Registration and Standard Web Hosting).
            $table->json('intake_schema')->nullable()->after('service_type_id');
        });
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropColumn('intake_schema');
        });
    }
};
