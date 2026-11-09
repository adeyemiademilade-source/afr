<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * "Vendor accepts the assignment: confirms availability and accepts the
     * agreed scope and delivery timeline."
     *
     * The column DEFAULT is 'accepted' on purpose: every assignment that
     * exists today was already being worked, so it must not suddenly look
     * like it is waiting for a response. Admin\JobAssignmentController::store
     * sets 'pending' explicitly for new assignments.
     */
    public function up(): void
    {
        Schema::table('job_assignments', function (Blueprint $table) {
            $table->string('acceptance_status', 20)->default('accepted')->after('status');
            $table->timestamp('responded_at')->nullable()->after('acceptance_status');
            $table->text('decline_reason')->nullable()->after('responded_at');
            // The agreed scope and delivery timeline the vendor is
            // accepting. Optional: set when assigning if known.
            $table->date('due_at')->nullable()->after('decline_reason');
            $table->text('scope_notes')->nullable()->after('due_at');
        });
    }

    public function down(): void
    {
        Schema::table('job_assignments', function (Blueprint $table) {
            $table->dropColumn(['acceptance_status', 'responded_at', 'decline_reason', 'due_at', 'scope_notes']);
        });
    }
};
