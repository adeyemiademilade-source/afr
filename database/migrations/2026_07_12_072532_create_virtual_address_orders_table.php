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
        Schema::create('virtual_address_orders', function (Blueprint $table) {
            $table->id();

            // Human-friendly reference shown in the admin UI, e.g. "VAD-001".
            $table->string('reference')->unique();

            $table->foreignId('client_id')
                ->constrained('clients')
                ->restrictOnDelete();

            // Virtual address is often bought alongside a registration
            // engagement (common for foreign-owned incorporations), but can
            // also be a standalone renewal.
            $table->foreignId('engagement_id')
                ->nullable()
                ->constrained('engagements')
                ->nullOnDelete();

            $table->foreignId('advisor_id')
                ->nullable()
                ->constrained('advisors')
                ->nullOnDelete();

            $table->enum('plan', ['monthly', 'quarterly', 'annual'])->default('annual');

            $table->enum('status', [
                'pending_payment',
                'active',
                'expiring_soon',
                'expired',
                'cancelled',
            ])->default('pending_payment');

            // The assigned address itself.
            $table->string('address_line')->nullable();
            $table->string('city')->nullable();
            $table->string('state')->nullable();

            $table->boolean('mail_forwarding_enabled')->default(false);

            $table->decimal('amount', 12, 2);
            $table->boolean('paid')->default(false);

            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->boolean('auto_renew')->default(false);

            $table->text('notes')->nullable();

            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
            $table->index('end_date');
            $table->index(['client_id', 'status']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('virtual_address_orders');
    }
};
