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
        Schema::create('compliance_obligations', function (Blueprint $table) {
            $table->id();

            // Human-friendly reference shown in the admin UI, e.g. "OBL-001".
            $table->string('reference')->unique();

            $table->foreignId('client_id')
                ->constrained('clients')
                ->cascadeOnDelete();

            // Nullable: some obligations (e.g. annual PAYE remittance) apply to
            // the client's business generally rather than one specific engagement.
            $table->foreignId('engagement_id')
                ->nullable()
                ->constrained('engagements')
                ->nullOnDelete();

            // Statutory obligation types seen in the admin dashboard.
            $table->enum('type', [
                'annual_returns',
                'vat_return',
                'paye_remittance',
                'tcc_renewal',
                'other',
            ]);

            $table->date('due_date');

            // Matches STATUS_STYLE keys in ModuleCompliance. Treat "due_soon" and
            // "overdue" as derived from due_date rather than hand-maintained —
            // recompute them on a daily scheduled command (or via an accessor)
            // so this column never silently goes stale.
            $table->enum('status', ['upcoming', 'due_soon', 'overdue', 'completed'])
                ->default('upcoming');

            $table->timestamp('completed_at')->nullable();

            // Tracks the "Send Reminders" action.
            $table->unsignedInteger('reminder_count')->default(0);
            $table->timestamp('last_reminder_sent_at')->nullable();

            $table->text('notes')->nullable();

            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
            $table->index('due_date');
            $table->index(['client_id', 'status']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('compliance_obligations');
    }
};
