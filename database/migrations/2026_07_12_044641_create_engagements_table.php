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
        Schema::create('engagements', function (Blueprint $table) {
            $table->id();

            // Human-friendly reference shown in the admin UI, e.g. "ENG-001".
            $table->string('reference')->unique();

            // The client this engagement is for.
            // Adjust the referenced table if clients are just "users" in your app.
            $table->foreignId('client_id')
                ->constrained('clients')
                ->restrictOnDelete();

            // Advisor/staff member currently assigned to the engagement.
            $table->foreignId('advisor_id')
                ->nullable()
                ->constrained('advisors')
                ->nullOnDelete();

            // Matches the entity types offered on the registration flow
            // (Business Name, Private Ltd, PLC, LLP, NGO/Trustee, Trademark, etc).
            $table->enum('type', [
                'business_name',
                'private_ltd',
                'plc',
                'llp',
                'ngo_trustee',
                'trademark',
                'reservation',
                'tin_vat',
                'other',
            ]);

            // Mirrors STATUS_META keys in the admin dashboard.
            $table->enum('status', [
                'draft',
                'pending_payment',
                'payment_received',
                'documents_requested',
                'documents_received',
                'cac_submitted',
                'cac_processing',
                'cac_approved',
                'cac_rejected',
                'completed',
                'cancelled',
            ])->default('draft');

            // Drives the SLA badge (on_track / at_risk / breached) in the list and kanban views.
            $table->enum('sla_status', ['on_track', 'at_risk', 'breached'])->default('on_track');

            $table->decimal('amount', 12, 2);
            $table->boolean('paid')->default(false);

            // Doc checklist progress shown as "docs / docsReq" in the UI.
            // documents_uploaded is denormalized here for fast list rendering; keep it
            // in sync with the real count from the documents table (e.g. via observer).
            $table->unsignedInteger('documents_required')->default(0);
            $table->unsignedInteger('documents_uploaded')->default(0);

            $table->text('notes')->nullable();

            $table->timestamp('completed_at')->nullable();

            $table->timestamps();
            $table->softDeletes();

            $table->index(['status']);
            $table->index(['sla_status']);
            $table->index(['client_id', 'status']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('engagements');
    }
};
