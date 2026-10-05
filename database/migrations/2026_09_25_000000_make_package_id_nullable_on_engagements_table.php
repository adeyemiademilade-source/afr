<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * 2026_07_12_092017_consolidate_service_tables_onto_packages made
     * engagements.package_id NOT NULL on the reasoning that "package_id
     * is the only source of truth for what was ordered" — true at the
     * time, since every Engagement was created from a catalog Package.
     *
     * The public cart (CartController::checkout(), service-detail-pages-
     * handover.md §2 "Option B") breaks that assumption on purpose: it
     * bundles one or more a-la-carte Services under a single Engagement
     * so they can share one payment, exactly the way a package's
     * services already do — but without there being a Package row at
     * all. That's a legitimate, permanent case (not leftover/dirty
     * data), so package_id needs to allow null again rather than this
     * being worked around with a placeholder Package.
     *
     * Same raw ALTER COLUMN approach as
     * 2026_07_15_193000_make_package_id_nullable_on_virtual_address_orders_table
     * — avoids pulling in doctrine/dbal just to flip nullability, and
     * avoids Blueprint::change() re-declaring (and potentially
     * dropping/recreating) the existing foreign key.
     */
    public function up(): void
    {
        $driver = Schema::getConnection()->getDriverName();

        match ($driver) {
            'pgsql' => DB::statement('ALTER TABLE engagements ALTER COLUMN package_id DROP NOT NULL'),
            'mysql' => DB::statement('ALTER TABLE engagements MODIFY package_id BIGINT UNSIGNED NULL'),
            // SQLite can't alter column nullability without rebuilding
            // the table; enforce via model/request validation locally,
            // same fallback the consolidate migration used.
            default => null,
        };
    }

    /**
     * Reverse the migrations.
     *
     * Only safe to run if no engagement currently has a null package_id
     * (i.e. no cart-checkout engagements exist) — clean those up first,
     * or this will fail.
     */
    public function down(): void
    {
        $driver = Schema::getConnection()->getDriverName();

        match ($driver) {
            'pgsql' => DB::statement('ALTER TABLE engagements ALTER COLUMN package_id SET NOT NULL'),
            'mysql' => DB::statement('ALTER TABLE engagements MODIFY package_id BIGINT UNSIGNED NOT NULL'),
            default => null,
        };
    }
};
