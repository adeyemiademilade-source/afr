<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_charge_settings', function (Blueprint $table) {
            $table->id();

            // VAT, added on top of an order's price. Off until staff turn it on.
            $table->boolean('vat_enabled')->default(false);
            $table->decimal('vat_rate', 5, 2)->default(7.50); // percent
            $table->string('vat_label', 20)->default('VAT');

            // Paystack's processing fee, passed on to the customer on card
            // payments. Defaults follow Paystack's published Nigeria policy for
            // local cards: 1.5% + ₦100, the ₦100 waived under ₦2,500, capped at
            // ₦2,000. Off until staff turn it on (otherwise the business absorbs it).
            $table->boolean('pass_gateway_fee')->default(false);
            $table->decimal('fee_percent', 5, 2)->default(1.50);
            $table->decimal('fee_flat', 10, 2)->default(100);
            $table->decimal('fee_flat_waived_below', 12, 2)->nullable()->default(2500);
            $table->decimal('fee_cap', 12, 2)->nullable()->default(2000);

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_charge_settings');
    }
};
