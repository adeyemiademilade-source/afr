<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A guest/client asking to be called back — what every "Book a
     * call" / "Speak to an advisor" / "Talk to an Advisor now!" CTA
     * across the marketing site (business-registration, services,
     * packages, contacts, blog, document-templates, the guest-chat
     * widget) now submits to (App\Http\Controllers\CallBookingController).
     * Deliberately its own table rather than reusing QuoteRequest:
     * a quote request is about pricing one or more services, this is
     * a scheduling request with no services attached at all — the
     * only thing staff need to do with it is assign an advisor and a
     * time. Mirrors QuoteRequest's shape closely (see that migration's
     * doc comment) — guest fields optional when signed in, everything
     * else nullable since an incomplete booking is still useful to
     * staff.
     *
     * `preferred_date`/`preferred_time` are what the guest asked for;
     * `scheduled_at` is what staff actually confirmed once an advisor
     * is assigned (Admin\CallBookingController::assign()) — kept
     * separate so a mismatch between what was requested and what was
     * booked stays visible instead of overwriting the guest's original
     * ask.
     */
    public function up(): void
    {
        Schema::create('call_bookings', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('client_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('email');
            $table->string('phone')->nullable();
            $table->date('preferred_date')->nullable();
            $table->string('preferred_time')->nullable();
            $table->string('topic')->nullable();
            $table->text('notes')->nullable();
            $table->string('status')->default('pending');
            $table->foreignId('advisor_id')->nullable()->constrained('advisors')->nullOnDelete();
            $table->dateTime('scheduled_at')->nullable();
            $table->foreignId('assigned_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('assigned_at')->nullable();
            $table->timestamps();

            $table->index('status');
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('call_bookings');
    }
};
