<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('job_assignment_files', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_assignment_id')->constrained()->cascadeOnDelete();
            // Who uploaded it — always the vendor's own user account
            // today (VendorJobController is the only writer), but a
            // plain user FK rather than assuming "vendor" so staff/admin
            // could attach something here later without a schema change.
            $table->foreignId('uploaded_by')->constrained('users')->cascadeOnDelete();
            $table->string('file_path');
            $table->string('original_filename');
            $table->string('mime_type')->nullable();
            $table->unsignedBigInteger('size_bytes')->nullable();
            // Free-text label the vendor gives the file at upload time —
            // e.g. "Signed survey report", "Site photos" — since a job
            // can have several deliverables and "document.pdf" alone
            // isn't enough to tell them apart on the job page.
            $table->string('title')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_assignment_files');
    }
};
