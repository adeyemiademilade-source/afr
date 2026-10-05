<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The "Tell us about your business" form on /contacts (contacts.tsx) —
     * a general enquiry, distinct from QuoteRequest (a-la-carte service
     * pricing) and CallBooking (a scheduled call): this is free-text,
     * open-ended contact from a visitor who may not yet know which
     * service they need. Staff triage it (Admin\BusinessEnquiryController)
     * the same way they triage quote requests/call bookings — a status
     * lifecycle plus an assigned handler, nothing provisioned
     * automatically.
     *
     * Mirrors QuoteRequest's shape (reference/status/handled_by) rather
     * than NewsletterSubscriber's (this has a real staff follow-up
     * workflow, not just a mailing-list flag). first_name/last_name are
     * kept separate rather than a single `name` column since the form
     * itself collects them separately.
     */
    public function up(): void
    {
        Schema::create('business_enquiries', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->string('first_name');
            $table->string('last_name');
            $table->string('email');
            $table->string('phone')->nullable();
            $table->string('company')->nullable();
            $table->string('enquiry_type');
            $table->text('message');
            $table->string('status')->default('pending');
            $table->foreignId('handled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index('status');
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('business_enquiries');
    }
};
