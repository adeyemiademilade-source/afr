<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('job_assignments', function (Blueprint $table) {
            // A vendor's proposed price for this job, submitted from
            // their own "My Jobs" detail page. Kept on the assignment
            // itself (not the underlying Engagement/ServiceOrder —
            // those already have their own client-facing amount/paid
            // columns for a different purpose: what the CLIENT owes).
            // This is what the VENDOR is asking to be paid for the work,
            // a separate number admin/staff reviews independently.
            $table->decimal('quoted_amount', 12, 2)->nullable()->after('progress_notes');
            $table->text('quote_notes')->nullable()->after('quoted_amount');
            $table->timestamp('quoted_at')->nullable()->after('quote_notes');
        });
    }

    public function down(): void
    {
        Schema::table('job_assignments', function (Blueprint $table) {
            $table->dropColumn(['quoted_amount', 'quote_notes', 'quoted_at']);
        });
    }
};
