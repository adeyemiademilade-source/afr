<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vendors', function (Blueprint $table) {
            // pending | verified | rejected. Defaults to 'pending' —
            // going forward, a vendor completes their own profile
            // (address/phone/CV — see VendorProfileController) and admin
            // reviews it here before the vendor can be assigned any work
            // (see JobAssignmentController::store's guard).
            $table->string('verification_status')->default('pending')->after('is_active');
            // Admin's feedback — set when rejecting, shown back to the
            // vendor on their profile page so they know what to fix.
            $table->text('verification_notes')->nullable()->after('verification_status');
            // When the vendor last saved their profile — every save resets
            // status to 'pending', so this doubles as "since when has this
            // been waiting on review".
            $table->timestamp('profile_submitted_at')->nullable()->after('verification_notes');
            $table->timestamp('verified_at')->nullable()->after('profile_submitted_at');
            $table->foreignId('verified_by')->nullable()->after('verified_at')
                ->constrained('users')->nullOnDelete();
        });

        // Grandfather in every vendor that already exists: these were
        // entered and reviewed by admin directly through the full
        // admin/vendors CRUD form (the only way a vendor row could be
        // created before this migration), so treating them as needing a
        // fresh vendor-submitted review would block already-trusted
        // vendors from new work for no reason. Only vendor rows created
        // AFTER this migration — and any edit a vendor makes to their
        // own profile from here on — go through the new 'pending' flow.
        DB::table('vendors')->update([
            'verification_status' => 'verified',
            'verified_at' => now(),
        ]);
    }

    public function down(): void
    {
        Schema::table('vendors', function (Blueprint $table) {
            $table->dropConstrainedForeignId('verified_by');
            $table->dropColumn(['verification_status', 'verification_notes', 'profile_submitted_at', 'verified_at']);
        });
    }
};
