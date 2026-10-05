<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Append-only audit trail for cases and filings: who changed what, and
     * when. Status, notes and sub-status used to be overwritten in place, so
     * nothing could say who completed a filing or what a note said before it
     * was edited.
     *
     * Rows hang off the filing (service_order_id) and/or the case
     * (engagement_id) they concern — a document on a filing carries both, a
     * case-level event only the engagement — which is what lets a partial
     * advisor be shown just their own filings' history. The actor's name and
     * role are copied onto the row so history survives a deleted account.
     */
    public function up(): void
    {
        Schema::create('case_activities', function (Blueprint $table) {
            $table->id();

            $table->foreignId('engagement_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('service_order_id')->nullable()->constrained()->nullOnDelete();

            // Null = the system (payment webhook, scheduled job).
            $table->foreignId('actor_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor_name')->nullable();
            $table->string('actor_role', 32)->nullable();

            // e.g. status_changed, notes_changed, document_approved — see CaseActivity.
            $table->string('event', 40);
            // Event-specific detail, usually { from, to }.
            $table->json('properties')->nullable();

            // Append-only: no updated_at.
            $table->timestamp('created_at')->useCurrent();

            $table->index(['engagement_id', 'created_at']);
            $table->index(['service_order_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('case_activities');
    }
};
