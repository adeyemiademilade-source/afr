<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Where a vendor actually gets paid. Collected on the vendor's own
     * registration/profile form (VendorProfileController) as well as the
     * admin vendors CRUD, and shown to admin next to the "Pay vendor"
     * form on the vendor page — see Admin\VendorPaymentController.
     *
     * account_number is a plain string, not an integer: NUBAN numbers are
     * fixed-width and can lead with a zero, which an integer column would
     * silently eat.
     */
    public function up(): void
    {
        Schema::table('vendors', function (Blueprint $table) {
            $table->string('bank_name')->nullable()->after('payment_term');
            // The name ON the account, which is not always the vendor's
            // business name or their contact_name — admin needs to see
            // the mismatch rather than have us assume one.
            $table->string('account_name')->nullable()->after('bank_name');
            $table->string('account_number')->nullable()->after('account_name');

            // Deliberately does NOT reset verification_status: a bank
            // change shouldn't pull a working vendor out of the
            // assignable pool (see VendorProfileController's
            // VERIFICATION_SENSITIVE_FIELDS comment). Instead we stamp
            // when the details last moved, so an admin about to transfer
            // money can see they changed recently and check before
            // sending — the cheapest guard against a hijacked vendor
            // account quietly redirecting payouts.
            $table->timestamp('bank_details_updated_at')->nullable()->after('account_number');
        });
    }

    public function down(): void
    {
        Schema::table('vendors', function (Blueprint $table) {
            $table->dropColumn(['bank_name', 'account_name', 'account_number', 'bank_details_updated_at']);
        });
    }
};
