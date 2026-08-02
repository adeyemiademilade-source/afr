<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Holds type-specific fields that don't belong on every order — e.g.
     * project-shaped orders (branding, most services) store brief/revisions/
     * deliverable_path/due_date here; subscription-shaped orders (virtual
     * address, digital marketing) store plan/dates/auto_renew here. See
     * the service-order unification design doc for the two shapes.
     * Nullable, same "absent means unset" convention as
     * service_types.intake_schema.
     */
    public function up(): void
    {
        Schema::table('service_orders', function (Blueprint $table) {
            $table->json('details')->nullable()->after('notes');
        });
    }

    public function down(): void
    {
        Schema::table('service_orders', function (Blueprint $table) {
            $table->dropColumn('details');
        });
    }
};