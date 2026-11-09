<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Vendor onboarding workflow (Vendor_Onboarding_Workflow.docx):
     *
     *   1. Registration        -> pending
     *   2. Verification        -> under_review, then screening_passed_at
     *   3. Partnership terms   -> agreement_accepted_at / agreement_version
     *   4. Mapping + activation -> active (service mapping lives in
     *                              service_type_vendor, see the next migration)
     *   5. Allocation          -> job_assignments.acceptance_status
     *
     * verification_status keeps its column but now carries the four
     * recommended statuses (pending, under_review, active, suspended) plus
     * the existing 'rejected' (= "changes requested"). The old 'verified'
     * value is renamed 'active' below.
     */
    public function up(): void
    {
        Schema::table('vendors', function (Blueprint $table) {
            // Registration checklist items that had no column yet. The
            // business name, contact person, email/phone, address (as the
            // operating location) and the uploaded document already exist.
            $table->string('registration_number')->nullable()->after('address');
            // Where the vendor can deliver — free text ("Lagos and Abuja",
            // "Nationwide, remote") because coverage is rarely a clean list.
            $table->string('service_coverage')->nullable()->after('registration_number');
            $table->text('qualifications')->nullable()->after('service_coverage');

            $table->timestamp('under_review_at')->nullable()->after('profile_submitted_at');
            // Screening is "documents and credentials checked and OK". It is
            // not a status of its own: the vendor stays under_review until
            // they have also accepted the agreement and been mapped.
            $table->timestamp('screening_passed_at')->nullable()->after('under_review_at');
            $table->foreignId('screened_by')->nullable()->after('screening_passed_at')
                ->constrained('users')->nullOnDelete();

            // Which wording was accepted, when, and from where — so a later
            // change to the agreement (VendorAgreement::VERSION) can be told
            // apart from what each vendor actually agreed to.
            $table->string('agreement_version', 40)->nullable()->after('screened_by');
            $table->timestamp('agreement_accepted_at')->nullable()->after('agreement_version');
            $table->string('agreement_accepted_ip', 45)->nullable()->after('agreement_accepted_at');

            $table->timestamp('activated_at')->nullable()->after('agreement_accepted_ip');
            $table->timestamp('suspended_at')->nullable()->after('activated_at');
            $table->text('suspension_reason')->nullable()->after('suspended_at');
        });

        // Vendors verified under the old flow are, by definition, approved
        // and eligible for work: carry them over as 'active' with screening
        // marked done. They have NOT accepted the agreement — that is
        // asked of them from their profile page but does not block them.
        DB::table('vendors')
            ->where('verification_status', 'verified')
            ->update([
                'verification_status' => 'active',
                'screening_passed_at' => DB::raw('COALESCE(verified_at, CURRENT_TIMESTAMP)'),
                'activated_at' => DB::raw('COALESCE(verified_at, CURRENT_TIMESTAMP)'),
            ]);
    }

    public function down(): void
    {
        DB::table('vendors')->where('verification_status', 'active')->update(['verification_status' => 'verified']);
        DB::table('vendors')->whereIn('verification_status', ['under_review', 'suspended'])->update(['verification_status' => 'pending']);

        Schema::table('vendors', function (Blueprint $table) {
            $table->dropConstrainedForeignId('screened_by');
            $table->dropColumn([
                'registration_number',
                'service_coverage',
                'qualifications',
                'under_review_at',
                'screening_passed_at',
                'agreement_version',
                'agreement_accepted_at',
                'agreement_accepted_ip',
                'activated_at',
                'suspended_at',
                'suspension_reason',
            ]);
        });
    }
};
