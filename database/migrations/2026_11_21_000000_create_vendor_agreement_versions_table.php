<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The vendor partnership agreement, editable from the admin pages
     * (Admin > Vendors > Partnership agreement) instead of living in code.
     *
     * One row per published version. The newest row is the agreement in
     * force; older rows are kept untouched so there is always a record of the
     * exact wording a vendor accepted (vendors.agreement_version points at a
     * row's `version`).
     *
     * Seeded with the wording that shipped in App\Support\VendorAgreement and
     * its version string, so vendors who have already accepted it stay
     * current.
     */
    public function up(): void
    {
        Schema::create('vendor_agreement_versions', function (Blueprint $table) {
            $table->id();
            $table->string('version')->unique();
            $table->json('clauses');
            $table->string('change_note', 500)->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        $clauses = [
                    [
                        'title' => 'Service standards',
                        'body' => 'You will deliver each assigned job with professional care and skill, within the scope and timeline you accepted for that job. You will keep DASformation informed of progress, raise problems early, and provide the documentation the job calls for. Work that does not meet the agreed scope may be returned for correction.',
                    ],
                    [
                        'title' => 'Commercial terms',
                        'body' => 'Your fee for each job is the invoice you submit and DASformation approves. Payment is made to the account on your profile in line with the payment terms agreed with you, once DASformation has verified the work is complete. You will not charge clients directly for work assigned through DASformation.',
                    ],
                    [
                        'title' => 'Confidentiality',
                        'body' => 'Client information, documents and instructions you receive through DASformation are confidential. You will use them only to deliver the assigned job, will not share them with anyone who does not need them, and will return or delete them when the job is closed.',
                    ],
                    [
                        'title' => 'Partnership terms',
                        'body' => 'You work with DASformation as an independent professional, not as an employee. DASformation chooses which approved vendor receives each job and you may accept or decline an assignment. Either party may end the partnership with written notice, and DASformation may suspend your eligibility for new assignments while a concern is resolved.',
                    ],
                ];

        DB::table('vendor_agreement_versions')->insert([
            'version' => '2026-11-v1',
            'clauses' => json_encode($clauses, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            'change_note' => 'Original agreement',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('vendor_agreement_versions');
    }
};
