<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Admin-configurable catalog of standard (non-premium) registration
     * prices per TLD — .com.ng, .com, .ng, .org.ng, etc. all cost
     * different amounts, so a single flat "Domain Name Registration"
     * price (the old ServiceSeeder figure) was never actually accurate;
     * this is what replaces it.
     *
     * Deliberately separate from domain_name_search_settings (which only
     * holds the namecheap/smartweb/both provider toggle) — that table is
     * "which provider answers availability", this one is "what do we
     * charge once it's available". Two different admin concerns that
     * happen to both be domain-search-adjacent.
     *
     * Only covers the *standard* price. Premium/aftermarket pricing
     * (Namecheap's PremiumRegistrationPrice) is still resolved live from
     * the provider at search time — see DomainNameSearchController — and
     * is never looked up here.
     */
    public function up(): void
    {
        Schema::create('domain_tld_prices', function (Blueprint $table) {
            $table->id();
            // Stored without the leading dot ("com.ng", not ".com.ng") so
            // it matches straight off the end of a checked domain string
            // (Str::after($domain, first-dot-of-registrable-label)).
            $table->string('tld')->unique();
            // Display form, e.g. ".com.ng" — kept alongside tld rather
            // than derived, since admins may want to relabel without
            // touching the matching key.
            $table->string('label');
            $table->decimal('price', 10, 2)->nullable();
            // Lets an admin retire a TLD from the extension picker
            // (provider stops carrying it, pricing not settled yet, etc.)
            // without deleting pricing history.
            $table->boolean('active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('domain_tld_prices');
    }
};
