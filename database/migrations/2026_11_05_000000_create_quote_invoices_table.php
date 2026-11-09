<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * An invoice staff raise against a quote request (see
     * Admin\QuoteInvoiceController). A quote request is only a lead — this
     * is the priced offer sent back to whoever asked for it.
     *
     * `lines` is a JSON snapshot — [{service_id, name, amount, answers}] —
     * for the same reason quote_requests.services is: the figures staff
     * agreed with the client must not move if a service's catalog price is
     * edited later. `answers` carries whatever the sender already filled in
     * on the quote form, so it can be copied onto the real orders.
     *
     * `token` is the secret in the emailed link (/invoices/{token}); it lets
     * a guest see their invoice and then log in / register to pay it.
     * `name`/`email` are snapshots of who it was issued to — payment is only
     * accepted from that email (or from the client who sent the request).
     *
     * `engagement_id` is set the first time the sender starts paying: the
     * invoice becomes a real Engagement + one ServiceOrder per line then
     * (Client\QuoteInvoiceController::pay()), never before, so an invoice
     * nobody pays leaves no unpaid orders behind.
     */
    public function up(): void
    {
        Schema::create('quote_invoices', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->string('token', 64)->unique();
            $table->foreignId('quote_request_id')->constrained()->cascadeOnDelete();
            $table->foreignId('client_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('engagement_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name');
            $table->string('email');
            $table->json('lines');
            $table->decimal('total', 12, 2);
            $table->text('notes')->nullable();
            $table->date('expires_at')->nullable();
            $table->string('status', 20)->default('sent');
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->index('status');
            $table->index('email');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quote_invoices');
    }
};
