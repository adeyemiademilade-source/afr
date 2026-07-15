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
        Schema::create('branding_orders', function (Blueprint $table) {
            $table->id();

            // Human-friendly reference shown in the admin UI, e.g. "BRD-001".
            $table->string('reference')->unique();

            $table->foreignId('client_id')
                ->constrained('clients')
                ->restrictOnDelete();

            // Branding is often bought alongside a registration engagement, but
            // can also be purchased standalone.
            $table->foreignId('engagement_id')
                ->nullable()
                ->constrained('engagements')
                ->nullOnDelete();

            // Designer/staff member assigned to the order.
            $table->foreignId('advisor_id')
                ->nullable()
                ->constrained('advisors')
                ->nullOnDelete();

            $table->enum('package', [
                'logo_design',
                'business_card',
                'letterhead',
                'full_brand_kit',
                'virtual_address',
                'social_media_kit',
                'other',
            ]);

            $table->enum('status', [
                'pending_payment',
                'in_progress',
                'in_review',
                'revision_requested',
                'approved',
                'delivered',
                'cancelled',
            ])->default('pending_payment');

            $table->decimal('amount', 12, 2);
            $table->boolean('paid')->default(false);

            // Simple revision tracking; bump revisions_used each time the
            // client requests a change and compare against revisions_included.
            $table->unsignedInteger('revisions_included')->default(2);
            $table->unsignedInteger('revisions_used')->default(0);

            // Client's design brief/requirements.
            $table->text('brief')->nullable();

            // Path to the final delivered file(s), e.g. a zipped brand kit.
            // For orders with many separate deliverables (logo variants, card
            // front/back, etc.), consider a companion branding_assets table
            // keyed on branding_order_id instead of a single path here.
            $table->string('deliverable_path')->nullable();
            $table->timestamp('delivered_at')->nullable();

            $table->date('due_date')->nullable();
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
        Schema::dropIfExists('branding_orders');
    }
};
