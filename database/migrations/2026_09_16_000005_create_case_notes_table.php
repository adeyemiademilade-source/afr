<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * An append-only log an advisor keeps against one of their own
     * Engagements while working it — same idea as JobAssignmentReport
     * on the vendor side, but there's no JobAssignment-equivalent
     * wrapper on the advisor side (Engagement.advisor_id is a direct
     * FK), so this attaches straight to engagements.
     */
    public function up(): void
    {
        Schema::create('case_notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('engagement_id')->constrained()->cascadeOnDelete();
            $table->foreignId('created_by')->constrained('advisors')->cascadeOnDelete();
            $table->text('content');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('case_notes');
    }
};
