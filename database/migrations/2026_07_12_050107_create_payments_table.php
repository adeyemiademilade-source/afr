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
        Schema::create('payments', function (Blueprint $table) {
            $table->id();

            // Human-friendly reference shown in the admin UI, e.g. "PAY-001".
            $table->string('reference')->unique();

            // The gateway/bank transaction reference, e.g. "FORM_ENG001_1718".
            $table->string('transaction_ref')->unique();

            $table->foreignId('client_id')
                ->constrained('clients')
                ->restrictOnDelete();

            $table->foreignId('engagement_id')
                ->constrained('engagements')
                ->restrictOnDelete();

            $table->decimal('amount', 12, 2);

            // "Full" vs "Deposit" in the mock data, plus a couple of states any
            // real payments flow needs (balance top-up, refund record).
            $table->enum('type', ['full', 'deposit', 'balance', 'refund'])->default('full');

            $table->enum('provider', ['paystack', 'bank_transfer', 'other'])->default('paystack');

            $table->enum('status', ['pending', 'success', 'failed', 'refunded'])->default('pending');

            // Raw gateway response payload, useful for reconciliation/support.
            $table->json('meta')->nullable();

            // Populated when an admin manually confirms a bank transfer
            // (the "Confirm" button shown for pending + Bank rows).
            $table->foreignId('confirmed_by')
                ->nullable()
                ->constrained('advisors')
                ->nullOnDelete();
            $table->timestamp('confirmed_at')->nullable();

            $table->timestamp('paid_at')->nullable();

            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
            $table->index(['client_id', 'status']);
            $table->index('engagement_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
