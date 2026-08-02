<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Retires the three order types absorbed into service_orders (see
     * the service-order unification design doc). Pre-launch, no live
     * rows — straight drops, no data migration needed. down() rebuilds
     * each table to its actual final schema (post location_id/plan/
     * package_id-drop migrations), not the original create-table state,
     * so a rollback restores what was really there, not an outdated copy.
     */
    public function up(): void
    {
        Schema::dropIfExists('branding_orders');
        Schema::dropIfExists('virtual_address_orders');
        Schema::dropIfExists('digital_marketing_orders');
    }

    public function down(): void
    {
        Schema::create('branding_orders', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('client_id')->constrained('clients')->restrictOnDelete();
            $table->foreignId('engagement_id')->nullable()->constrained('engagements')->nullOnDelete();
            $table->foreignId('advisor_id')->nullable()->constrained('advisors')->nullOnDelete();
            $table->enum('package', [
                'logo_design', 'business_card', 'letterhead', 'full_brand_kit',
                'virtual_address', 'social_media_kit', 'other',
            ]);
            $table->enum('status', [
                'pending_payment', 'in_progress', 'in_review', 'revision_requested',
                'approved', 'delivered', 'cancelled',
            ])->default('pending_payment');
            $table->decimal('amount', 12, 2);
            $table->boolean('paid')->default(false);
            $table->unsignedInteger('revisions_included')->default(2);
            $table->unsignedInteger('revisions_used')->default(0);
            $table->text('brief')->nullable();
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

        Schema::create('virtual_address_orders', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('client_id')->constrained('clients')->restrictOnDelete();
            $table->foreignId('engagement_id')->nullable()->constrained('engagements')->nullOnDelete();
            $table->foreignId('advisor_id')->nullable()->constrained('advisors')->nullOnDelete();
            // Reflects the real final schema: location_id (not inline
            // address columns), plan added, package_id dropped — per
            // this session's migrations, not the original create-table.
            $table->foreignId('location_id')->nullable()->constrained('locations')->nullOnDelete();
            $table->enum('plan', ['monthly', 'quarterly', 'annual'])->default('annual');
            $table->enum('status', [
                'pending_payment', 'active', 'expiring_soon', 'expired', 'cancelled',
            ])->default('pending_payment');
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

        Schema::create('digital_marketing_orders', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('client_id')->constrained('clients')->restrictOnDelete();
            $table->foreignId('engagement_id')->nullable()->constrained('engagements')->nullOnDelete();
            $table->foreignId('advisor_id')->nullable()->constrained('advisors')->nullOnDelete();
            $table->enum('package', [
                'social_media_management', 'seo', 'paid_ads', 'website_setup',
                'full_package', 'other',
            ]);
            $table->enum('status', [
                'pending_payment', 'onboarding', 'in_progress', 'paused', 'completed', 'cancelled',
            ])->default('pending_payment');
            $table->enum('billing_cycle', ['one_time', 'monthly', 'quarterly'])->default('monthly');
            $table->decimal('amount', 12, 2);
            $table->boolean('paid')->default(false);
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->text('scope')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->index('status');
            $table->index('package');
            $table->index(['client_id', 'status']);
        });
    }
};