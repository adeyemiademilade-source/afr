<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Engagement no longer tracks its own order state directly — that now
     * lives on the ServiceOrder row(s) created under it (one per Service in
     * the purchased Package), same as branding/virtual-address/digital-
     * marketing. package_id and sla_status stay: package_id because Package
     * itself is not being retired, sla_status because it's a case-level
     * concept with no ServiceOrder equivalent. See Engagement's computed
     * status/amount/paid/documents_* accessors, which derive these from
     * serviceOrders() instead.
     */
    public function up(): void
    {
        Schema::table('engagements', function (Blueprint $table) {
            $table->dropColumn(['status', 'amount', 'paid', 'documents_required', 'documents_uploaded']);
        });
    }

    public function down(): void
    {
        Schema::table('engagements', function (Blueprint $table) {
            $table->enum('status', [
                'draft', 'pending_payment', 'payment_received', 'documents_requested',
                'documents_received', 'cac_submitted', 'cac_processing', 'cac_approved',
                'cac_rejected', 'completed', 'cancelled',
            ])->default('draft')->after('package_id');

            $table->decimal('amount', 12, 2)->default(0)->after('sla_status');
            $table->boolean('paid')->default(false)->after('amount');
            $table->unsignedInteger('documents_required')->default(0)->after('paid');
            $table->unsignedInteger('documents_uploaded')->default(0)->after('documents_required');
        });
    }
};