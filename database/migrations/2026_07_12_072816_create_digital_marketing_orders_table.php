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
        Schema::create('digital_marketing_orders', function (Blueprint $table) {
            $table->id();

            // Human-friendly reference shown in the admin UI, e.g. "DMK-001".
            $table->string('reference')->unique();

            $table->foreignId('client_id')
                ->constrained('clients')
                ->restrictOnDelete();

            $table->foreignId('engagement_id')
                ->nullable()
                ->constrained('engagements')
                ->nullOnDelete();

            // Marketer/staff member assigned to the account.
            $table->foreignId('advisor_id')
                ->nullable()
                ->constrained('advisors')
                ->nullOnDelete();

            $table->enum('package', [
                'social_media_management',
                'seo',
                'paid_ads',
                'website_setup',
                'full_package',
                'other',
            ]);

            $table->enum('status', [
                'pending_payment',
                'onboarding',
                'in_progress',
                'paused',
                'completed',
                'cancelled',
            ])->default('pending_payment');

            // Most marketing packages are recurring; one_time covers things
            // like a single website setup.
            $table->enum('billing_cycle', ['one_time', 'monthly', 'quarterly'])->default('monthly');

            $table->decimal('amount', 12, 2);
            $table->boolean('paid')->default(false);

            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();

            // What was agreed/scoped for this package (e.g. "12 posts/month,
            // 2 ad campaigns").
            $table->text('scope')->nullable();
            $table->text('notes')->nullable();

            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
            $table->index('package');
            $table->index(['client_id', 'status']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('digital_marketing_orders');
    }
};
