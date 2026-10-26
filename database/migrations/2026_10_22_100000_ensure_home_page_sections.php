<?php

use App\Support\HomePageContent;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Brings an already-deployed database up to date with the home page's
     * editable sections (PageContentSeeder only runs on fresh installs /
     * manual re-seeds, so a section added later never reached live sites):
     *
     *  - creates any home section that is missing (e.g. "Why choose us"),
     *    plus the new "pricing" section (headline, FAQs, advisor CTA);
     *  - adds the newly editable fields (Why us headline/stats/labels,
     *    address CTA copy, branding cards & bundle, hero search microcopy…)
     *    to sections that already exist.
     *
     * Additive only — a value an admin has already edited is never touched.
     */
    public function up(): void
    {
        HomePageContent::ensure();
    }

    public function down(): void
    {
        // Intentionally empty: removing content an admin may since have edited
        // would lose their work, and the extra keys are harmless.
    }
};
