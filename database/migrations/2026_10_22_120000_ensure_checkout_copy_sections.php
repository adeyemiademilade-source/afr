<?php

use App\Support\MarketingPageContent;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Adds the reserved "Cart & domain search" page (slug site-checkout) — the
     * cart page, domain / business-name search fields, "before you add this to
     * your cart" prompt and the cart buttons on the package and service pages.
     * Additive and idempotent: MarketingPageContent::ensure() never overwrites
     * an edited value, so it is safe even though an earlier migration already ran it.
     */
    public function up(): void
    {
        MarketingPageContent::ensure();
    }

    public function down(): void
    {
        // Intentionally empty — see the home page migration.
    }
};
