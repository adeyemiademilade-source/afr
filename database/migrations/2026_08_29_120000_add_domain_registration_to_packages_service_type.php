<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Laravel's enum() column on Postgres is implemented as a plain string
     * column plus a CHECK constraint (Postgres has no native ALTER TYPE ADD
     * VALUE support through the schema builder), so adding a new allowed
     * value means dropping and recreating that constraint.
     */
    private const OLD_VALUES = [
        'business_name',
        'private_ltd',
        'plc',
        'llp',
        'ngo_trustee',
        'trademark',
        'reservation',
        'tin_vat',
        'branding',
        'virtual_address',
        'digital_marketing',
    ];

    private const NEW_VALUES = [
        ...self::OLD_VALUES,
        'domain_registration',
    ];

    public function up(): void
    {
        if (Schema::getConnection()->getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('ALTER TABLE packages DROP CONSTRAINT IF EXISTS packages_service_type_check');

        $list = collect(self::NEW_VALUES)
            ->map(fn (string $value) => "'{$value}'")
            ->implode(', ');

        DB::statement("ALTER TABLE packages ADD CONSTRAINT packages_service_type_check CHECK (service_type IN ({$list}))");
    }

    public function down(): void
    {
        if (Schema::getConnection()->getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('ALTER TABLE packages DROP CONSTRAINT IF EXISTS packages_service_type_check');

        $list = collect(self::OLD_VALUES)
            ->map(fn (string $value) => "'{$value}'")
            ->implode(', ');

        DB::statement("ALTER TABLE packages ADD CONSTRAINT packages_service_type_check CHECK (service_type IN ({$list}))");
    }
};
