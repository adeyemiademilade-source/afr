<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Money going OUT to a vendor against an invoice they submitted
     * (JobAssignment.quote_lines / quoted_amount — see
     * 2026_09_14_000000_add_invoice_to_job_assignments_table).
     *
     * Deliberately NOT the existing `payments` table: that one is money
     * coming IN from a client (it requires client_id + a unique gateway
     * transaction_ref, and Payment::PAYABLE_TYPES only ever resolves to
     * Engagement/ServiceOrder). A disbursement has a different shape —
     * it's tied to the vendor's invoice, is recorded by an admin rather
     * than a gateway, and carries a receipt the vendor has to confirm.
     */
    public function up(): void
    {
        Schema::create('vendor_payments', function (Blueprint $table) {
            $table->id();

            // Human-friendly reference shown on both sides, e.g. "VPY-001".
            $table->string('reference')->unique();

            // The invoice being paid. Part-payments are allowed, so this
            // is a hasMany from the assignment, not a one-to-one.
            $table->foreignId('job_assignment_id')->constrained()->cascadeOnDelete();

            // Denormalized from job_assignments.vendor_id so per-vendor
            // totals (VendorController::show's stats) don't have to join
            // through assignments. Set server-side from the assignment,
            // never from request input.
            $table->foreignId('vendor_id')->constrained()->cascadeOnDelete();

            // The admin/staff user who recorded the payment.
            $table->foreignId('paid_by')->nullable()->constrained('users')->nullOnDelete();

            $table->decimal('amount', 12, 2);

            $table->string('method')->default('bank_transfer'); // see VendorPayment::METHODS
            // Bank/gateway transfer reference, cheque number, etc.
            $table->string('transaction_ref')->nullable();
            $table->timestamp('paid_at');
            $table->text('note')->nullable();

            // The payment certificate / receipt the admin uploads for the
            // vendor to see. Stored on the 'local' disk and streamed back
            // through a controller (same pattern as vendor documents and
            // JobAssignmentFile) — never public.
            $table->string('receipt_path')->nullable();
            $table->string('receipt_original_name')->nullable();
            $table->string('receipt_mime_type')->nullable();
            $table->unsignedBigInteger('receipt_size_bytes')->nullable();

            // pending:   recorded by admin, vendor hasn't acknowledged yet
            // confirmed: vendor confirms the money actually landed
            // disputed:  vendor says it didn't / the amount is wrong,
            //            with confirmation_notes explaining
            $table->string('confirmation_status')->default('pending');
            $table->text('confirmation_notes')->nullable();
            $table->timestamp('confirmed_at')->nullable();

            $table->timestamps();

            $table->index(['vendor_id', 'confirmation_status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vendor_payments');
    }
};
