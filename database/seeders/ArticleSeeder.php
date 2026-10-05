<?php

namespace Database\Seeders;

use App\Models\Article;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * One-time migration of the old hand-copied JSON content (see
 * PageContentSeeder's former blog_articles.json / blog_guides.json /
 * document_templates_articles.json) into real Article rows. From here
 * on, editing content happens through Admin > Website Pages > Articles,
 * not by touching these JSON files — they're kept only as the seed
 * source so a fresh install still launches with real example content.
 *
 * Guides are seeded once as type='guide' and shown on BOTH blog.tsx and
 * document-templates.tsx (see PageController::articleOverridesFor) —
 * document_templates_guides.json was an exact duplicate of
 * blog_guides.json before this, which is the duplication this module
 * exists to remove.
 */
class ArticleSeeder extends Seeder
{
    public function run(): void
    {
        $this->seedFrom('blog_articles.json', Article::TYPE_BLOG_ARTICLE, fn (array $item, int $i) => [
            'title' => $item['title'],
            'slug' => Str::slug($item['title']),
            'category' => $item['category'] ?? null,
            'excerpt' => $item['excerpt'] ?? null,
            'author' => $item['author'] ?? null,
            'published_at' => isset($item['date']) ? Carbon::parse($item['date']) : null,
            'read_time' => $item['readTime'] ?? null,
            'views' => $item['views'] ?? null,
            'photo' => $item['photo'] ?? null,
            'tags' => $item['tags'] ?? [],
            'body' => $item['body'] ?? [],
            'featured' => (bool) ($item['featured'] ?? false),
            'sort_order' => $i,
        ]);

        $this->seedFrom('blog_guides.json', Article::TYPE_GUIDE, fn (array $item, int $i) => [
            'title' => $item['title'],
            'slug' => Str::slug($item['title']),
            'excerpt' => $item['description'] ?? null,
            'icon' => $item['icon'] ?? null,
            'color' => $item['color'] ?? null,
            'chapters' => $item['chapters'] ?? null,
            'read_time' => $item['readTime'] ?? null,
            'photo' => $item['photo'] ?? null,
            'tags' => $item['tags'] ?? [],
            'body' => $item['body'] ?? [],
            'sort_order' => $i,
        ]);

        // document_templates_articles.json duplicated blog_articles.json
        // verbatim (see the audit that led here) — seeded once, as its
        // own type, so it can now be edited independently of the blog
        // posts it happened to start out identical to.
        $this->seedFrom('document_templates_articles.json', Article::TYPE_DOCUMENT_TEMPLATE, fn (array $item, int $i) => [
            'title' => $item['title'],
            'slug' => Str::slug($item['title']),
            'category' => $item['category'] ?? null,
            'excerpt' => $item['excerpt'] ?? null,
            'author' => $item['author'] ?? null,
            'published_at' => isset($item['date']) ? Carbon::parse($item['date']) : null,
            'read_time' => $item['readTime'] ?? null,
            'views' => $item['views'] ?? null,
            'photo' => $item['photo'] ?? null,
            'tags' => $item['tags'] ?? [],
            'body' => $item['body'] ?? [],
            'featured' => (bool) ($item['featured'] ?? false),
            'sort_order' => $i,
        ]);
    }

    /**
     * @param  callable(array, int): array  $map
     */
    protected function seedFrom(string $filename, string $type, callable $map): void
    {
        $path = database_path("seeders/page_content/{$filename}");

        if (! file_exists($path)) {
            return;
        }

        $items = json_decode(file_get_contents($path), true) ?? [];

        foreach ($items as $i => $item) {
            $attributes = array_merge(['type' => $type, 'is_published' => true], $map($item, $i));

            Article::updateOrCreate(
                ['type' => $type, 'slug' => $attributes['slug']],
                $attributes
            );
        }
    }
}
