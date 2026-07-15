<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tables that get a package_id column, in the order they're altered.
     */
    private array $tables = [
        'engagements',
        'branding_orders',
        'virtual_address_orders',
        'digital_marketing_orders',
    ];

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        foreach ($this->tables as $tableName) {
            Schema::table($tableName, function (Blueprint $table) {
                // Nullable: existing rows (and any manually-priced one-off
                // order) don't have to be tied to a catalog package.
                $table->foreignId('package_id')
                    ->nullable()
                    ->after('id')
                    ->constrained('packages')
                    ->nullOnDelete();
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        foreach ($this->tables as $tableName) {
            Schema::table($tableName, function (Blueprint $table) {
                $table->dropConstrainedForeignId('package_id');
            });
        }
    }
};
