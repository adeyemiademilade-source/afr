<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Refunds.
     *
     * payments: when a successful payment was refunded, by which user, and
     * why. (status = 'refunded' already existed; nothing recorded the rest.)
     *
     * service_orders.refunded_at: the order-level mark that what it paid for
     * was refunded. `paid` goes back to false when that happens, so on its own
     * a refunded order would read "Unpaid / pay now" — refunded_at is what lets
     * every label say "Refunded" instead and stops the order being re-paid.
     */
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->timestamp('refunded_at')->nullable()->after('paid_at');
            $table->foreignId('refunded_by_user_id')
                ->nullable()
                ->after('refunded_at')
                ->constrained('users')
                ->nullOnDelete();
            $table->string('refund_reason', 500)->nullable()->after('refunded_by_user_id');
        });

        Schema::table('service_orders', function (Blueprint $table) {
            $table->timestamp('refunded_at')->nullable()->after('paid');
        });
    }

    public function down(): void
    {
        Schema::table('service_orders', function (Blueprint $table) {
            $table->dropColumn('refunded_at');
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('refunded_by_user_id');
            $table->dropColumn(['refunded_at', 'refund_reason']);
        });
    }
};
