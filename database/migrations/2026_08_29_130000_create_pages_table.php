<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Unifies content for every marketing/front-of-site page (home, about,
     * services, packages, team, blog, faqs, contacts, business-registration,
     * document-templates, ...) behind one admin-editable module instead of
     * each page hardcoding its own copy in the .tsx file. A page's actual
     * content lives in page_sections (see that migration); this table is
     * the page-level record: which route it belongs to, its SEO metadata,
     * and whether it's published.
     */
    public function up(): void
    {
        Schema::create('pages', function (Blueprint $table) {
            $table->id();

            // Matches the front-end route path, e.g. "about", "faqs",
            // "business-registration". "home" is the special case for "/".
            $table->string('slug')->unique();

            // Internal label shown in the admin list — not rendered
            // on the front end (that's meta_title / the page's own hero).
            $table->string('title');

            $table->string('meta_title')->nullable();
            $table->text('meta_description')->nullable();

            // Which front-end component renders this page's sections —
            // lets the admin UI validate/label section "type" options
            // per page without a separate lookup table.
            $table->string('template');

            $table->boolean('is_published')->default(true);

            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pages');
    }
};
