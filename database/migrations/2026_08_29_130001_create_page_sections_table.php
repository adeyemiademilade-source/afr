<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A page_section is one editable content block on a page — a hero, a
     * list of FAQs, a grid of team members, a set of blog posts, and so
     * on. `key` is the identifier the page's React component reads to
     * find its data (e.g. "hero", "faq_items", "team_members"); `content`
     * is the block's actual data as JSON, shaped however that key's
     * front-end component expects it. Keeping content as JSON (rather
     * than a rigid column-per-field schema) is what lets one module
     * cover every page here — they have wildly different shapes (an FAQ
     * entry looks nothing like a team member or a hero) without a
     * separate table per page.
     */
    public function up(): void
    {
        Schema::create('page_sections', function (Blueprint $table) {
            $table->id();

            $table->foreignId('page_id')->constrained()->cascadeOnDelete();

            // e.g. "hero", "faq_categories", "faq_items", "team_members",
            // "posts", "services_list". Unique per page so a page's React
            // component can look a section up by key.
            $table->string('key');

            // Admin-facing label for what kind of block this is (free text,
            // e.g. "Hero", "FAQ list", "Team grid") — purely descriptive,
            // shown in the admin editor.
            $table->string('type');

            $table->json('content');

            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);

            $table->timestamps();

            $table->unique(['page_id', 'key']);
            $table->index(['page_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('page_sections');
    }
};
