<?php

use App\Support\MarketingPageContent;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Creates the public "Knowledge base" page (route /knowledge-base) with its
     * hero, labels, contact card, topics and guides, all editable under
     * Admin > Website pages.
     *
     * Additive only, like the other ensure_* migrations: nothing an admin has
     * already edited is changed or removed, and a page an admin deleted stays
     * deleted.
     */
    public function up(): void
    {
        MarketingPageContent::ensure();
    }

    public function down(): void
    {
        // Intentionally empty — see ensure_marketing_page_sections.
    }
};
