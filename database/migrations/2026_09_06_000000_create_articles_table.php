<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * One table for all three long-form content types the marketing site
     * shows: blog posts (blog.tsx), business guides (shown on BOTH
     * blog.tsx and document-templates.tsx — previously two hand-copied
     * JSON files that had to be kept in sync manually), and document
     * template articles (document-templates.tsx). `type` distinguishes
     * them; not every column applies to every type (a guide has
     * `chapters`, a blog post has an `author` — both nullable), which is
     * the same "wide table, nullable per-type columns" trade PageSection
     * makes with its JSON `content` column, just normalized here since
     * these three types are stable and similar enough to share real
     * columns rather than one opaque JSON blob.
     */
    public function up(): void
    {
        Schema::create('articles', function (Blueprint $table) {
            $table->id();

            // 'blog_article' | 'guide' | 'document_template'
            $table->string('type')->index();

            $table->string('title');
            $table->string('slug');

            // Free-text category id, matched against each page's own
            // hardcoded category list (see blog.tsx / document-templates.tsx
            // CATEGORIES) for its label/color — not a foreign key.
            $table->string('category')->nullable();

            $table->text('excerpt')->nullable();

            // { name, role, initials, color } — blog_article only.
            $table->json('author')->nullable();

            $table->date('published_at')->nullable();
            $table->string('read_time')->nullable();

            // Display-only vanity metric (blog_article) — free text so it
            // can be seeded/typed as "4,821" without a formatter.
            $table->string('views')->nullable();

            $table->string('photo')->nullable();

            // Lucide icon name — guide only (see GUIDE_ICON_MAP in blog.tsx
            // / document-templates.tsx for the string -> component map).
            $table->string('icon')->nullable();
            $table->string('color')->nullable();

            // guide only.
            $table->unsignedInteger('chapters')->nullable();

            $table->json('tags')->nullable();

            // Array of { type: 'para'|'heading'|'list'|'cta', text?, items? }
            // blocks — the long-form content itself.
            $table->json('body')->nullable();

            $table->boolean('featured')->default(false);
            $table->boolean('is_published')->default(true);
            $table->unsignedInteger('sort_order')->default(0);

            $table->timestamps();
            $table->softDeletes();

            $table->unique(['type', 'slug']);
            $table->index(['type', 'is_published', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('articles');
    }
};
