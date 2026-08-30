<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * An order placed against a variable-price service (Service.price is
     * null) is created with a null amount — "awaiting quote" — until an
     * advisor assesses the job and an admin sets the amount via
     * Admin\ServiceOrderController::update(). Raw ALTER COLUMN for the
     * same doctrine/dbal reason as the sibling migration on services.price.
     */
    public function up(): void
    {
        DB::statement('ALTER TABLE service_orders ALTER COLUMN amount DROP NOT NULL');
    }

    /**
     * Reverse the migrations.
     *
     * Only safe if no service order currently has a null amount — quote
     * or remove those rows before rolling back, or this will fail.
     */
    public function down(): void
    {
        DB::statement('ALTER TABLE service_orders ALTER COLUMN amount SET NOT NULL');
    }
};
