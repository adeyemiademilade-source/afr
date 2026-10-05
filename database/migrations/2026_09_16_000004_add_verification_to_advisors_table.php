<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Mirrors 2026_09_13_010000_add_verification_to_vendors_table: an
     * advisor is invited by admin (name/email/title/department — see
     * AdvisorController::store) and then completes the rest of their own
     * profile (location/bio/photo — see the new AdvisorProfileController)
     * before admin reviews and verifies them at /admin/advisors.
     *
     * Deliberately additive only (new nullable/defaulted columns) rather
     * than altering advisors.user_id or advisors.title — this project's
     * sqlite default has no doctrine/dbal installed, so a column
     * ->change() isn't safe to assume here the way it would be for a
     * straight add.
     */
    public function up(): void
    {
        Schema::table('advisors', function (Blueprint $table) {
            $table->string('verification_status')->default('pending')->after('status');
            $table->text('verification_notes')->nullable()->after('verification_status');
            $table->timestamp('profile_submitted_at')->nullable()->after('verification_notes');
            $table->timestamp('verified_at')->nullable()->after('profile_submitted_at');
            $table->foreignId('verified_by')->nullable()->after('verified_at')
                ->constrained('users')->nullOnDelete();
        });

        // Grandfather in every advisor that already exists — same
        // reasoning as the vendor migration this mirrors: these were
        // added by admin directly (the only way an advisor row could be
        // created before this migration), so there's nothing pending
        // review about them.
        DB::table('advisors')->update([
            'verification_status' => 'verified',
            'verified_at' => now(),
        ]);
    }

    public function down(): void
    {
        Schema::table('advisors', function (Blueprint $table) {
            $table->dropConstrainedForeignId('verified_by');
            $table->dropColumn(['verification_status', 'verification_notes', 'profile_submitted_at', 'verified_at']);
        });
    }
};
