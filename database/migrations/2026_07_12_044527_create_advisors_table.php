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
        Schema::create('advisors', function (Blueprint $table) {
            $table->id();

            // Human-friendly reference shown in the admin UI, e.g. "ADV-001".
            $table->string('reference')->unique();

            // Every advisor is a staff user account (admin/agent role handled
            // by your existing EnsureUserHasRole middleware).
            $table->foreignId('user_id')
                ->unique()
                ->constrained('users')
                ->cascadeOnDelete();

            // Job title shown under the advisor's name, e.g. "Head of Corporate Services".
            $table->string('title');
            $table->string('department')->nullable();
            $table->string('location')->nullable();

            $table->enum('status', ['active', 'inactive', 'suspended'])->default('active');

            // Caseload capacity used to render the "cases / max" progress bar.
            // The current case count is derived from engagements.advisor_id
            // (e.g. via withCount('activeEngagements')) rather than stored here,
            // so it can never drift out of sync.
            $table->unsignedInteger('max_cases')->default(20);

            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('advisors');
    }
};
