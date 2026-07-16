<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * package_id's foreign key is defined ->nullOnDelete(), but the column
     * itself is NOT NULL — so deleting a Package that's still referenced by
     * a virtual_address_orders row fails on the cascade instead of nulling
     * it out as the constraint promises. Using a raw ALTER COLUMN here
     * rather than Blueprint::change() avoids pulling in doctrine/dbal just
     * to flip nullability, and avoids Blueprint::change() re-declaring (and
     * potentially dropping/recreating) the existing foreign key.
     */
    public function up(): void
    {
        DB::statement('ALTER TABLE virtual_address_orders ALTER COLUMN package_id DROP NOT NULL');
    }

    /**
     * Reverse the migrations.
     *
     * Only safe to run if no row currently has a null package_id — clean up
     * any such rows before rolling back, or this will fail.
     */
    public function down(): void
    {
        DB::statement('ALTER TABLE virtual_address_orders ALTER COLUMN package_id SET NOT NULL');
    }
};
