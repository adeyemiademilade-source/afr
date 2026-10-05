<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Email-only newsletter signups — the footer's "Get business tips
     * in your inbox" card (cta-footer.jsx), submitted through the
     * reusable <NewsletterSubscribeForm /> component so any other page
     * can carry the same form later without a new backend. Deliberately
     * its own tiny table rather than reusing CallBooking/QuoteRequest's
     * shape: there's no name/phone/notes here, no staff workflow to run
     * against it (nothing gets "assigned"), and no reference code — the
     * email address is already the unique, human-meaningful identifier,
     * so unlike CallBooking/QuoteRequest this skips the HasReference
     * trait entirely.
     *
     * `source` records which page/CTA the address came in from (e.g.
     * "footer") purely for admin filtering — not shown to the
     * subscriber, and safe to leave null for rows created before this
     * existed.
     *
     * `status` is only ever 'active' or 'unsubscribed' (see
     * NewsletterSubscriber::STATUSES) — kept as a plain string rather
     * than a boolean so a future status (e.g. 'bounced') doesn't need
     * a schema change, same convention as CallBooking/QuoteRequest.
     * `unsubscribed_at` is nullable and only ever set going one
     * direction; re-subscribing the same email clears it back to null
     * rather than tracking history, since nothing downstream needs a
     * full audit trail of status flips for a single mailing-list flag.
     */
    public function up(): void
    {
        Schema::create('newsletter_subscribers', function (Blueprint $table) {
            $table->id();
            $table->string('email')->unique();
            $table->string('status')->default('active');
            $table->string('source')->nullable();
            $table->dateTime('unsubscribed_at')->nullable();
            $table->timestamps();

            $table->index('status');
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('newsletter_subscribers');
    }
};
