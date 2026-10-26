<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Columns that are now fully replaced by packages.service_type /
     * packages.name / packages.billing_cycle via the package_id relation.
     */
    private array $columnsToDrop = [
        'engagements' => ['type'],
        'branding_orders' => ['package'],
        'virtual_address_orders' => ['plan'],
        'digital_marketing_orders' => ['package', 'billing_cycle'],
    ];

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Drop the redundant classification columns.
        foreach ($this->columnsToDrop as $tableName => $columns) {
            // SQLite (used by the test suite) refuses to drop a column that
            // is still covered by an index, so drop those indexes first.
            // MySQL/Postgres would handle this implicitly; doing it
            // explicitly is harmless there.
            $this->dropIndexesCovering($tableName, $columns);

            Schema::table($tableName, function ($table) use ($columns) {
                $table->dropColumn($columns);
            });
        }

        // package_id was added nullable in 2026_07_11_000810; now that it's
        // the only source of truth for what was ordered, require it.
        $driver = Schema::getConnection()->getDriverName();

        foreach (array_keys($this->columnsToDrop) as $tableName) {
            match ($driver) {
                'mysql' => DB::statement(
                    "ALTER TABLE {$tableName} MODIFY package_id BIGINT UNSIGNED NOT NULL"
                ),
                'pgsql' => DB::statement(
                    "ALTER TABLE {$tableName} ALTER COLUMN package_id SET NOT NULL"
                ),
                // SQLite can't alter column nullability without rebuilding
                // the table; enforce via model/request validation locally.
                default => null,
            };
        }
    }

    /**
     * Drop every index on $tableName that includes any of $columns.
     */
    private function dropIndexesCovering(string $tableName, array $columns): void
    {
        foreach (Schema::getIndexes($tableName) as $index) {
            if ($index['primary'] ?? false) {
                continue;
            }

            if (array_intersect($columns, $index['columns'])) {
                $name = $index['name'];

                Schema::table($tableName, function ($table) use ($name) {
                    $table->dropIndex($name);
                });
            }
        }
    }

    /**
     * Reverse the migrations.
     *
     * Note: this restores the columns but not their original data — anything
     * that was already dropped is gone. It also relaxes package_id back to
     * nullable so the restored (empty) columns don't leave existing rows in
     * an invalid state.
     */
    public function down(): void
    {
        $driver = Schema::getConnection()->getDriverName();

        foreach (array_keys($this->columnsToDrop) as $tableName) {
            match ($driver) {
                'mysql' => DB::statement(
                    "ALTER TABLE {$tableName} MODIFY package_id BIGINT UNSIGNED NULL"
                ),
                'pgsql' => DB::statement(
                    "ALTER TABLE {$tableName} ALTER COLUMN package_id DROP NOT NULL"
                ),
                default => null,
            };
        }

        Schema::table('engagements', function ($table) {
            $table->enum('type', [
                'business_name', 'private_ltd', 'plc', 'llp', 'ngo_trustee',
                'trademark', 'reservation', 'tin_vat', 'branding',
                'virtual_address', 'digital_marketing',
            ])->nullable()->after('advisor_id');
        });

        Schema::table('branding_orders', function ($table) {
            $table->enum('package', [
                'logo_design', 'business_card', 'letterhead', 'full_brand_kit',
                'virtual_address', 'social_media_kit', 'other',
            ])->nullable()->after('advisor_id');
        });

        Schema::table('virtual_address_orders', function ($table) {
            $table->enum('plan', ['monthly', 'quarterly', 'annual'])
                ->nullable()->after('advisor_id');
        });

        Schema::table('digital_marketing_orders', function ($table) {
            $table->enum('package', [
                'social_media_management', 'seo', 'paid_ads',
                'website_setup', 'full_package', 'other',
            ])->nullable()->after('advisor_id');
            $table->enum('billing_cycle', ['one_time', 'monthly', 'quarterly'])
                ->nullable()->after('package');
        });
    }
};