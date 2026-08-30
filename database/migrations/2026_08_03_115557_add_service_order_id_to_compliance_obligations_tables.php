<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Lets a ComplianceObligation point at the specific ServiceOrder
     * (filing) that generated it, not just the umbrella Engagement — a
     * bundled package can now produce several distinct obligations (e.g.
     * annual_returns from an incorporation filing AND vat_return from a
     * VAT registration under the same engagement), and engagement_id
     * alone can't tell them apart. Nullable: obligations created
     * manually, or not tied to any specific order, are still valid.
     */
    public function up(): void
    {
        Schema::table('compliance_obligations', function (Blueprint $table) {
            $table->foreignId('service_order_id')
                ->nullable()
                ->after('engagement_id')
                ->constrained('service_orders')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('compliance_obligations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('service_order_id');
        });
    }
};