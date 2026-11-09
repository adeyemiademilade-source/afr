<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * `amount` stays the TOTAL taken (it is what Paystack is asked to charge and
     * what the gateway check compares). The breakdown below says how much of it
     * is the order's price, VAT and the passed-on gateway fee, so revenue can be
     * reported without tax or fees. Older rows have no breakdown (subtotal null =
     * the whole amount was the price).
     */
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->decimal('subtotal', 12, 2)->nullable()->after('amount');
            $table->decimal('vat_rate', 5, 2)->nullable()->after('subtotal');
            $table->decimal('vat_amount', 12, 2)->default(0)->after('vat_rate');
            $table->decimal('gateway_fee', 12, 2)->default(0)->after('vat_amount');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn(['subtotal', 'vat_rate', 'vat_amount', 'gateway_fee']);
        });
    }
};
