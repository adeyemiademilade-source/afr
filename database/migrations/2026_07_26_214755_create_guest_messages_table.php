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
        Schema::create('guest_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('guest_conversation_id')->constrained()->cascadeOnDelete();
            $table->enum('sender_type', ['visitor', 'advisor']);
            $table->foreignId('sender_advisor_id')->nullable()->constrained('advisors')->nullOnDelete();
            $table->text('body');
            $table->timestamps();

            $table->index('guest_conversation_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('guest_messages');
    }
};
