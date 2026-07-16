<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('virtual_address_orders', function (Blueprint $table) {
            $table->foreignId('location_id')
                ->nullable()
                ->after('advisor_id')
                ->constrained('locations')
                ->nullOnDelete();
        });

        // The order previously stored its own copy of the address. Now that
        // it points at a shared `locations` record, the inline columns are
        // redundant, so they're dropped in a separate schema operation
        // (required by some drivers, e.g. SQLite, when altering + dropping
        // in the same table block).
        Schema::table('virtual_address_orders', function (Blueprint $table) {
            $table->dropColumn(['address_line', 'city', 'state']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('virtual_address_orders', function (Blueprint $table) {
            $table->string('address_line')->nullable();
            $table->string('city')->nullable();
            $table->string('state')->nullable();
        });

        Schema::table('virtual_address_orders', function (Blueprint $table) {
            $table->dropConstrainedForeignId('location_id');
        });
    }
};
