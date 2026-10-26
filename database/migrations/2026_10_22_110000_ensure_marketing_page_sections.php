<?php

use App\Support\MarketingPageContent;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Makes the remaining hardcoded marketing copy editable on live sites:
     * contacts (form labels, success message, "what happens next", book-a-call
     * card, FAQs), packages (labels, help card, FAQs), the package and service
     * detail pages (new "Package detail" / "Service detail" pages with headings,
     * badges and the three-step block), FAQs, blog, team, press, careers,
     * services and document templates.
     *
     * Additive only: nothing an admin already edited is changed or removed.
     * PageContentSeeder doesn't run on deploy, so without this the new fields
     * would never appear in Website pages for an existing database.
     */
    public function up(): void
    {
        MarketingPageContent::ensure();
    }

    public function down(): void
    {
        // Intentionally empty — see HomePageContent migration.
    }
};
