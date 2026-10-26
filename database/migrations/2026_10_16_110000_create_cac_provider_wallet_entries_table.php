<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Guarded so the migration is re-runnable if the table already exists.
        if (Schema::hasTable('cac_provider_wallet_entries')) {
            return;
        }

        // Money put into (or corrected on) a name-search provider's prepaid
        // wallet. The balance is these entries minus the priced API calls
        // (cac_name_searches.cost) made since the first entry — see
        // App\Support\CacWallets.
        Schema::create('cac_provider_wallet_entries', function (Blueprint $table) {
            $table->id();
            $table->string('provider')->index(); // prembly | mono | interswitch | vas_premium
            $table->string('type')->default('topup'); // topup | adjustment (adjustment may be negative)
            $table->decimal('amount', 12, 2);
            $table->date('funded_at');
            $table->string('note')->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cac_provider_wallet_entries');
    }
};
