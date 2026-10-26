<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Internal discussion between admin/staff and the advisors on a case or
     * a standalone order — never shown to the client.
     *
     * Hangs off the case (engagement_id) and/or the filing (service_order_id)
     * the same way case_activities does: a filing message on a case carries
     * both, a case-wide message only the engagement, a standalone order's
     * message only the order. That is what lets a partial advisor be shown
     * the case-wide messages plus those on their own filings. Author name and
     * role are copied onto the row so the thread survives a deleted account.
     */
    public function up(): void
    {
        Schema::create('case_discussion_messages', function (Blueprint $table) {
            $table->id();

            $table->foreignId('engagement_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('service_order_id')->nullable()->constrained()->cascadeOnDelete();

            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('author_name');
            $table->string('author_role', 32)->nullable();

            $table->text('body');
            $table->timestamps();

            $table->index(['engagement_id', 'created_at']);
            $table->index(['service_order_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('case_discussion_messages');
    }
};
