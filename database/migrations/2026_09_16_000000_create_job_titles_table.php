<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A picklist of advisor job titles, e.g. "Corporate Services Advisor",
     * "Head of Compliance". Same pattern as ServiceType/vendor lookup
     * tables below: this exists purely to feed the admin/advisor-facing
     * <select> so titles are chosen from a controlled list instead of
     * free text — advisors.title itself stays a plain string column
     * (matches the existing "not a live foreign key" pattern already
     * used for vendors.category/service_type), so an admin can still
     * type something one-off without a migration if the list is ever
     * missing an entry.
     */
    public function up(): void
    {
        Schema::create('job_titles', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_titles');
    }
};
