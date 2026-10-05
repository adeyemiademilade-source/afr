<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('job_assignments', function (Blueprint $table) {
            // The vendor's quote as an itemized invoice — an array of
            // {description, price} lines. quoted_amount (existing column)
            // stays as the computed total of these lines, so every place
            // that already reads quoted_amount keeps working unchanged.
            $table->json('quote_lines')->nullable()->after('quote_notes');

            // draft: vendor hasn't submitted an invoice yet (matches a
            //        null quoted_at, kept as an explicit state for the
            //        frontend rather than inferring it from nulls).
            // submitted: vendor has submitted/resubmitted, awaiting
            //        admin review.
            // approved: admin approved — locked from further vendor
            //        edits (see VendorJobController::submitQuote).
            // returned: admin sent it back with quote_review_notes for
            //        the vendor to fix and resubmit.
            $table->string('quote_status')->default('draft')->after('quote_lines');

            $table->foreignId('quote_reviewed_by')->nullable()->after('quote_status')
                ->constrained('users')->nullOnDelete();
            $table->timestamp('quote_reviewed_at')->nullable()->after('quote_reviewed_by');
            $table->text('quote_review_notes')->nullable()->after('quote_reviewed_at');
        });
    }

    public function down(): void
    {
        Schema::table('job_assignments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('quote_reviewed_by');
            $table->dropColumn(['quote_lines', 'quote_status', 'quote_reviewed_at', 'quote_review_notes']);
        });
    }
};
