<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Customer-service tickets. A client picks a department and writes a
     * report; the department answers in the same thread, and both sides
     * see every message (there are deliberately no internal-only notes).
     *
     *  - departments gains `accepts_tickets` (is it offered in the client's
     *    "Department" picker) and `support_email` (an optional shared inbox
     *    that is copied on that department's ticket emails).
     *  - department_user says which staff / advisors work a department's
     *    tickets. A department with no members falls back to every
     *    admin and staff account (see App\Support\Tickets).
     */
    public function up(): void
    {
        Schema::table('departments', function (Blueprint $table) {
            $table->boolean('accepts_tickets')->default(true)->after('is_active');
            $table->string('support_email')->nullable()->after('accepts_tickets');
        });

        Schema::create('department_user', function (Blueprint $table) {
            $table->id();
            $table->foreignId('department_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['department_id', 'user_id']);
        });

        Schema::create('tickets', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            // The account that opened it (the client's login).
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('department_id')->constrained()->restrictOnDelete();
            // The staff member / advisor who has taken it, if anyone has.
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->string('subject', 160);
            $table->string('priority', 20)->default('normal');
            $table->string('status', 30)->default('open');
            $table->timestamp('last_message_at')->nullable();
            // 'client' | 'staff' — who wrote last, i.e. whose turn it isn't.
            $table->string('last_message_by', 10)->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamp('closed_at')->nullable();
            $table->timestamps();

            $table->index(['client_id', 'status']);
            $table->index(['department_id', 'status']);
            $table->index('last_message_at');
        });

        Schema::create('ticket_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ticket_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // 'client' | 'staff' — fixed at write time so the thread still
            // reads correctly if the author's role changes later.
            $table->string('author_type', 10);
            $table->text('body');
            $table->timestamps();

            $table->index(['ticket_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ticket_messages');
        Schema::dropIfExists('tickets');
        Schema::dropIfExists('department_user');

        Schema::table('departments', function (Blueprint $table) {
            $table->dropColumn(['accepts_tickets', 'support_email']);
        });
    }
};
