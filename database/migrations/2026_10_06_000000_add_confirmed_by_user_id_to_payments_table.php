<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Who confirmed a manual (bank-transfer) payment.
     *
     * payments.confirmed_by points at the `advisors` table, but the people
     * who confirm payments are admins and staff, who have no advisor row —
     * so it was always saved empty and nothing recorded who confirmed what.
     * This is the confirming user's own account. confirmed_by is left as it
     * is (Advisor::confirmedPayments() still uses it).
     */
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->foreignId('confirmed_by_user_id')
                ->nullable()
                ->after('confirmed_by')
                ->constrained('users')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('confirmed_by_user_id');
        });
    }
};
