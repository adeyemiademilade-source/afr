<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // What one successful BVN/NIN API call cost the business (₦). Null =
        // not billed (failed, reused, TIN, or no price configured). Accounting
        // reads these as an expense and the provider wallet draws them down.
        if (Schema::hasTable('kyc_verifications') && ! Schema::hasColumn('kyc_verifications', 'cost')) {
            Schema::table('kyc_verifications', function (Blueprint $table) {
                $table->decimal('cost', 12, 2)->nullable()->after('http_status');
                $table->index(['created_at', 'type']);
            });
        }

        // Each time the wallet balance shown on the provider's own dashboard
        // is compared with the books.
        if (! Schema::hasTable('cac_provider_wallet_reconciliations')) {
            Schema::create('cac_provider_wallet_reconciliations', function (Blueprint $table) {
                $table->id();
                $table->string('provider')->index();
                $table->decimal('ledger_balance', 12, 2);   // what our books said at that moment
                $table->decimal('provider_balance', 12, 2); // what the provider's dashboard showed
                $table->decimal('variance', 12, 2);         // ledger - provider (positive = books overstate)
                $table->foreignId('adjustment_entry_id')->nullable()->constrained('cac_provider_wallet_entries')->nullOnDelete();
                $table->string('note')->nullable();
                $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('cac_provider_wallet_reconciliations');

        if (Schema::hasColumn('kyc_verifications', 'cost')) {
            Schema::table('kyc_verifications', function (Blueprint $table) {
                $table->dropIndex(['created_at', 'type']);
                $table->dropColumn('cost');
            });
        }
    }
};
