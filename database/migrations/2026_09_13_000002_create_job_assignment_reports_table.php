<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('job_assignment_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_assignment_id')->constrained()->cascadeOnDelete();
            $table->foreignId('uploaded_by')->constrained('users')->cascadeOnDelete();
            // A vendor can submit more than one over the life of a job
            // (a progress update, then a final report) — this is a log,
            // not a single field to overwrite.
            $table->text('content');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_assignment_reports');
    }
};
