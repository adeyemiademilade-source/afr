<?php

use App\Models\JobAssignmentFile;
use App\Support\VendorDeliverables;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

/**
 * Vendor uploads now also become a `documents` row on the order (see
 * App\Support\VendorDeliverables). This adds the link column and publishes
 * every file vendors uploaded BEFORE this change, so they show up on the
 * Admin > Documents page, the advisor's account and the client's order too.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('job_assignment_files', 'document_id')) {
            Schema::table('job_assignment_files', function (Blueprint $table) {
                $table->foreignId('document_id')->nullable()->after('title')
                    ->constrained('documents')->nullOnDelete();
            });
        }

        $published = 0;
        $skipped = 0;

        // eachById, not each(): rows drop out of the whereNull filter as they are
        // published, which would make offset-based chunking skip files.
        JobAssignmentFile::query()->whereNull('document_id')->eachById(function (JobAssignmentFile $file) use (&$published, &$skipped) {
            try {
                VendorDeliverables::publish($file) ? $published++ : $skipped++;
            } catch (\Throwable $e) {
                $skipped++;
                report($e);
            }
        });

        Log::info('Vendor files published as order documents', compact('published', 'skipped'));
    }

    public function down(): void
    {
        if (Schema::hasColumn('job_assignment_files', 'document_id')) {
            Schema::table('job_assignment_files', function (Blueprint $table) {
                $table->dropConstrainedForeignId('document_id');
            });
        }
    }
};
