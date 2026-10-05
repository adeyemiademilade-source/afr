<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A picklist backing vendors.service_type (e.g. "Printing",
     * "Web Development", "Courier & Logistics"). Feeds the admin
     * vendors form and the vendor's own profile form's <select> —
     * vendors.service_type itself stays a plain string column (see
     * 2026_07_19_023135_create_vendors_table's comment on why it was
     * never a live foreign key), so this is a source of options, not a
     * constraint enforced at the database level.
     */
    public function up(): void
    {
        Schema::create('vendor_types', function (Blueprint $table) {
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
        Schema::dropIfExists('vendor_types');
    }
};
