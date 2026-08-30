<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Some services (e.g. anything scoped/quoted after an assessment)
     * don't have a fixed catalog price. Null here means "determined per
     * job" — see Service::hasFixedPrice() and the client/admin messaging
     * that reads it. Raw ALTER COLUMN (not Blueprint::change()) for the
     * same reason as 2026_07_15_193000_make_package_id_nullable_on_
     * virtual_address_orders_table: avoids pulling in doctrine/dbal.
     */
    public function up(): void
    {
        DB::statement('ALTER TABLE services ALTER COLUMN price DROP NOT NULL');
    }

    /**
     * Reverse the migrations.
     *
     * Only safe if no service currently has a null price — backfill or
     * remove those rows before rolling back, or this will fail.
     */
    public function down(): void
    {
        DB::statement('ALTER TABLE services ALTER COLUMN price SET NOT NULL');
    }
};
