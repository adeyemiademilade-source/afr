<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('job_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vendor_id')->constrained()->cascadeOnDelete();
            // Polymorphic target — the branding order, digital marketing
            // order, engagement (business registration), etc. being
            // assigned. Lets staff/admin assign a vendor to any module's
            // record without a schema change per module.
            $table->morphs('assignable');
            $table->foreignId('assigned_by')->constrained('users')->cascadeOnDelete();
            $table->string('status')->default('pending'); // pending | in_progress | completed | on_hold
            $table->text('progress_notes')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_assignments');
    }
};