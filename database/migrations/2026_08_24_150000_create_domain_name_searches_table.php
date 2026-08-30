<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Records of Namecheap domains.check calls, mirroring how
     * cac_name_searches records Prembly/Mono calls — same idea, different
     * provider and a couple of domain-specific fields (premium/price)
     * instead of CAC's similar-names list.
     */
    public function up(): void
    {
        Schema::create('domain_name_searches', function (Blueprint $table) {
            $table->id();
            $table->string('domain');
            $table->boolean('available')->nullable();
            // Namecheap flags some available domains as "premium" (elevated
            // registration price set by the registry, not Namecheap's
            // standard pricing) — surfaced so the client isn't surprised by
            // the price on the actual registration step later.
            $table->boolean('premium')->default(false);
            $table->decimal('price', 10, 2)->nullable();
            // Null when the Namecheap call itself failed (network error,
            // non-2xx, or an unexpected payload shape) rather than a normal
            // available/taken result.
            $table->boolean('succeeded')->default(true);
            $table->string('provider')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('ip_address')->nullable();
            $table->timestamps();

            $table->index('domain');
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('domain_name_searches');
    }
};
