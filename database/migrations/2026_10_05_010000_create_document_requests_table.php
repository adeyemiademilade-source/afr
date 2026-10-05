<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * "Please send us X": an advisor asks the client for a document that
     * isn't one of the service's standard slots (a proof of address, a
     * clearer scan). Attaches to a case or a single filing the same way a
     * document does (documentable_type/id), and is fulfilled by the client's
     * next upload against it.
     */
    public function up(): void
    {
        Schema::create('document_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->string('documentable_type');
            $table->unsignedBigInteger('documentable_id');
            $table->string('label', 160);
            $table->text('note')->nullable();
            // open | fulfilled | cancelled
            $table->string('status', 16)->default('open');
            $table->foreignId('requested_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('fulfilled_document_id')->nullable()->constrained('documents')->nullOnDelete();
            $table->timestamp('fulfilled_at')->nullable();
            $table->timestamps();

            $table->index(['documentable_type', 'documentable_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_requests');
    }
};
