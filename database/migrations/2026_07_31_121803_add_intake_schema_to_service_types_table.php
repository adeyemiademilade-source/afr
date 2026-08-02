<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('service_types', function (Blueprint $table) {
            // Holds { "questions": [...], "required_documents": [...] }
            // for this service type's step-by-step intake form. Nullable
            // on purpose: a newly-created type has no schema yet until
            // staff fill one in — the wizard falls back to a generic
            // form/checklist rather than breaking when this is null.
            $table->json('intake_schema')->nullable()->after('description');
        });
    }

    public function down(): void
    {
        Schema::table('service_types', function (Blueprint $table) {
            $table->dropColumn('intake_schema');
        });
    }
};