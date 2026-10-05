<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Comment threads on a service order's pieces: one thread per
     * document (DASFORMATION's or the client's own) and one per intake
     * answer. target_type is 'document' | 'answer'; target_key is the
     * document id (as a string) or the intake question key — a string
     * rather than a FK because an answer has no row of its own (answers
     * live in service_orders.details.answers).
     */
    public function up(): void
    {
        Schema::create('order_comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('target_type', 20);
            $table->string('target_key', 191);
            $table->text('body');
            $table->timestamps();

            $table->index(['service_order_id', 'target_type', 'target_key'], 'order_comments_target_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_comments');
    }
};
