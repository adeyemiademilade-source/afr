<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Which service categories (ServiceType rows) a vendor works in.
        // One row serves both onboarding steps:
        //   - Registration: the vendor picks their areas of expertise ->
        //     rows with approved_at NULL ("requested").
        //   - Service mapping & activation: DASformation confirms the ones
        //     that fit -> approved_at / approved_by set.
        // Only approved rows count when allocating work.
        Schema::create('service_type_vendor', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vendor_id')->constrained()->cascadeOnDelete();
            $table->foreignId('service_type_id')->constrained()->cascadeOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['vendor_id', 'service_type_id']);
        });

        // The registration form takes several supporting documents
        // (registration certificate, licences, CV...), where vendors.document_path
        // only ever held one. document_path stays and points at the most
        // recent upload so existing screens keep working.
        Schema::create('vendor_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vendor_id')->constrained()->cascadeOnDelete();
            $table->string('file_path');
            $table->string('original_filename');
            $table->string('mime_type')->nullable();
            $table->unsignedBigInteger('size_bytes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vendor_documents');
        Schema::dropIfExists('service_type_vendor');
    }
};
