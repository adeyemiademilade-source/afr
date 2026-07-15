<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('documents', function (Blueprint $table) {
            $table->id();

            // Human-friendly reference shown in the admin UI, e.g. "DOC-001".
            $table->string('reference')->unique();

            $table->foreignId('client_id')
                ->constrained('clients')
                ->cascadeOnDelete();

            // Nullable in case documents can be uploaded ahead of an engagement
            // being created; drop ->nullable() if a document must always belong
            // to one.
            $table->foreignId('engagement_id')
                ->nullable()
                ->constrained('engagements')
                ->nullOnDelete();

            // Document type label shown in the UI, e.g. "National ID", "Utility Bill".
            $table->string('type');

            // Storage details for the actual uploaded file (e.g. S3 key/path).
            $table->string('file_path');
            $table->string('original_filename')->nullable();
            $table->string('mime_type')->nullable();
            $table->unsignedBigInteger('size_bytes')->default(0);

            // Matches the Pending / Approved / Reject actions in ModuleDocuments.
            $table->enum('status', ['pending', 'approved', 'rejected'])->default('pending');
            $table->text('rejection_reason')->nullable();

            // Advisor who approved/rejected the document.
            $table->foreignId('reviewed_by')
                ->nullable()
                ->constrained('advisors')
                ->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();

            $table->timestamps();
            $table->softDeletes();

            $table->index(['client_id', 'status']);
            $table->index('status');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('documents');
    }
};
