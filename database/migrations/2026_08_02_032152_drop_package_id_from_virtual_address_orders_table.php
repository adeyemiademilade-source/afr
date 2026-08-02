<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * package_id was never in VirtualAddressOrder::$fillable and had no
     * real use once the column was made nullable
     * (2026_07_15_193000_make_package_id_nullable_on_virtual_address_orders_table).
     * No live rows exist to migrate off it — straight drop.
     */
    public function up(): void
    {
        Schema::table('virtual_address_orders', function (Blueprint $table) {
            $table->dropConstrainedForeignId('package_id');
        });
    }

    public function down(): void
    {
        Schema::table('virtual_address_orders', function (Blueprint $table) {
            $table->foreignId('package_id')
                ->nullable()
                ->after('advisor_id')
                ->constrained('packages')
                ->nullOnDelete();
        });
    }
};