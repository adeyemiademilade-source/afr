<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Original values, defined in 2026_07_11_000200_create_engagements_table.
     */
    private array $originalTypes = [
        'business_name', 'private_ltd', 'plc', 'llp', 'ngo_trustee',
        'trademark', 'reservation', 'tin_vat', 'other',
    ];

    /**
     * New service types being added so branding, virtual address, and
     * digital marketing each flow through the same engagement pipeline
     * (status, SLA, advisor assignment) as a registration does.
     */
    private array $newTypes = ['branding', 'virtual_address', 'digital_marketing'];

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $driver = Schema::getConnection()->getDriverName();
        $all = "'" . implode("','", [...$this->originalTypes, ...$this->newTypes]) . "'";

        match ($driver) {
            'mysql' => DB::statement(
                "ALTER TABLE engagements MODIFY COLUMN type ENUM({$all}) NOT NULL"
            ),
            // Laravel's enum() on Postgres compiles to varchar + a CHECK
            // constraint (Postgres has no portable native enum), so we widen
            // that constraint instead. Adjust the constraint name below if
            // your Postgres naming convention differs.
            'pgsql' => tap(null, function () use ($all) {
                DB::statement('ALTER TABLE engagements DROP CONSTRAINT IF EXISTS engagements_type_check');
                DB::statement("ALTER TABLE engagements ADD CONSTRAINT engagements_type_check CHECK (type IN ({$all}))");
            }),
            // SQLite can't widen a CHECK-based enum without rebuilding the
            // table; skip here and rely on model/request validation locally.
            default => null,
        };
    }

    /**
     * Reverse the migrations.
     *
     * Note: this will fail (MySQL) or reject existing rows (Postgres) if any
     * engagement already uses one of the new types — reassign or remove
     * those rows before rolling back.
     */
    public function down(): void
    {
        $driver = Schema::getConnection()->getDriverName();
        $original = "'" . implode("','", $this->originalTypes) . "'";

        match ($driver) {
            'mysql' => DB::statement(
                "ALTER TABLE engagements MODIFY COLUMN type ENUM({$original}) NOT NULL"
            ),
            'pgsql' => tap(null, function () use ($original) {
                DB::statement('ALTER TABLE engagements DROP CONSTRAINT IF EXISTS engagements_type_check');
                DB::statement("ALTER TABLE engagements ADD CONSTRAINT engagements_type_check CHECK (type IN ({$original}))");
            }),
            default => null,
        };
    }
};
