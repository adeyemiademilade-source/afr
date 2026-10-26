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
        $columns = ['status', 'amount', 'paid', 'documents_required', 'documents_uploaded'];

        // engagements_status_index and engagements_client_id_status_index
        // cover `status`; SQLite can't drop a column that is still indexed.
        $this->dropIndexesCovering('engagements', $columns);

        Schema::table('engagements', function (Blueprint $table) use ($columns) {
            $table->dropColumn($columns);
        });
    }

    /**
     * Drop every non-primary index on $tableName that includes any of
     * $columns. SQLite refuses to drop a column that is still indexed;
     * MySQL/Postgres don't care, so this is harmless there.
     */
    private function dropIndexesCovering(string $tableName, array $columns): void
    {
        foreach (Schema::getIndexes($tableName) as $index) {
            if ($index['primary'] ?? false) {
                continue;
            }

            if (array_intersect($columns, $index['columns'])) {
                $name = $index['name'];

                Schema::table($tableName, function (Blueprint $table) use ($name) {
                    $table->dropIndex($name);
                });
            }
        }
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