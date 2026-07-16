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
            $table->enum('plan', ['monthly', 'quarterly', 'annual'])->default('annual')->after('location_id');
        });
    }


    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('virtual_address_orders', function (Blueprint $table) {
            //
        });
    }
};
