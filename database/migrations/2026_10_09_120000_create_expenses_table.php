<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Operating expenses the business pays itself (rent, software, ads,
     * salaries...) — the one kind of money-out that has no table yet.
     *
     * Money IN is `payments` (client payments) and money OUT to vendors is
     * `vendor_payments`; accounting reads both as they are and adds this
     * table for everything else. Soft-deleted rather than destroyed so a
     * voided expense stays on record.
     */
    public function up(): void
    {
        Schema::create('expenses', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique(); // e.g. "EXP-001"

            $table->string('category');            // see Expense::CATEGORIES
            $table->string('description');
            $table->decimal('amount', 12, 2);
            $table->date('expense_date');

            // Optional link to a vendor company, or a free-text payee when
            // the money went to someone who isn't a vendor record.
            $table->foreignId('vendor_id')->nullable()->constrained()->nullOnDelete();
            $table->string('payee')->nullable();

            $table->string('method')->default('bank_transfer'); // see Expense::METHODS
            $table->string('transaction_ref')->nullable();
            $table->text('note')->nullable();

            // Optional receipt — local disk, streamed through the
            // controller (never public), same as vendor payment receipts.
            $table->string('receipt_path')->nullable();
            $table->string('receipt_original_name')->nullable();
            $table->string('receipt_mime_type')->nullable();

            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();

            $table->timestamps();
            $table->softDeletes();

            $table->index('expense_date');
            $table->index('category');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('expenses');
    }
};
