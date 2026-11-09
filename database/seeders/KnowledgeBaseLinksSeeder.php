<?php

namespace Database\Seeders;

use App\Models\Page;
use App\Support\SharedCatalog;
use Illuminate\Database\Seeder;

/**
 * Adds the "Knowledge Base" (/knowledge-base) link to the saved site header
 * and footer on databases that already exist:
 *
 *  - Header: Resources menu, "Learn" group, right after "Blog & Business Guides".
 *  - Footer: "Company" column, right after "Blog & Resources".
 *
 * PageContentSeeder already contains both links for fresh installs, but it
 * replaces the whole header/footer content, which would wipe edits an admin
 * made in Website pages. This seeder is the safe one for a live site: it only
 * inserts the link when it is missing, never changes anything else, and can
 * be run as often as you like.
 *
 *     php artisan db:seed --class=KnowledgeBaseLinksSeeder
 */
class KnowledgeBaseLinksSeeder extends Seeder
{
    private const HREF = '/knowledge-base';

    public function run(): void
    {
        $header = $this->addToHeader();
        $footer = $this->addToFooter();

        SharedCatalog::flush();

        $this->command?->info("Header: {$header}. Footer: {$footer}.");
    }

    private function addToHeader(): string
    {
        $section = Page::where('slug', 'site-header')->first()
            ?->sections()->where('key', 'nav_items')->first();

        if (! $section || ! is_array($section->content)) {
            return 'site header not seeded yet (run PageContentSeeder), skipped';
        }

        $items = $section->content;

        if ($this->contains($items)) {
            return 'already has the link';
        }

        $link = [
            'icon' => 'BookOpen',
            'label' => 'Knowledge Base',
            'sub' => 'Step-by-step help guides',
            'href' => self::HREF,
        ];

        foreach ($items as $i => $item) {
            if (! is_array($item) || strcasecmp((string) ($item['label'] ?? ''), 'Resources') !== 0) {
                continue;
            }

            $groups = $item['groups'] ?? [];

            if (! is_array($groups) || $groups === []) {
                return 'Resources menu has no groups, skipped';
            }

            // Prefer the "Learn" group; otherwise the first one.
            $target = 0;
            foreach ($groups as $g => $group) {
                if (is_array($group) && strcasecmp((string) ($group['heading'] ?? ''), 'Learn') === 0) {
                    $target = $g;
                    break;
                }
            }

            $links = $groups[$target]['items'] ?? [];
            $links = is_array($links) ? array_values($links) : [];

            // Place it right after the blog link when there is one, else at the end.
            $at = count($links);
            foreach ($links as $n => $existing) {
                if (is_array($existing) && ($existing['href'] ?? null) === '/blog') {
                    $at = $n + 1;
                    break;
                }
            }

            array_splice($links, $at, 0, [$link]);
            $items[$i]['groups'][$target]['items'] = $links;

            $section->update(['content' => array_values($items)]);

            return 'link added to Resources';
        }

        return 'no Resources menu found, skipped';
    }

    private function addToFooter(): string
    {
        $section = Page::where('slug', 'site-footer')->first()
            ?->sections()->where('key', 'link_columns')->first();

        if (! $section || ! is_array($section->content)) {
            return 'site footer not seeded yet (run PageContentSeeder), skipped';
        }

        $columns = $section->content;

        if ($this->contains($columns)) {
            return 'already has the link';
        }

        $link = ['label' => 'Knowledge Base', 'href' => self::HREF];

        // "Company" column, otherwise the last column.
        $target = array_key_last($columns);
        foreach ($columns as $c => $column) {
            if (is_array($column) && strcasecmp((string) ($column['heading'] ?? ''), 'Company') === 0) {
                $target = $c;
                break;
            }
        }

        if ($target === null || ! is_array($columns[$target])) {
            return 'no footer columns found, skipped';
        }

        $links = $columns[$target]['links'] ?? [];
        $links = is_array($links) ? array_values($links) : [];

        $at = count($links);
        foreach ($links as $n => $existing) {
            if (is_array($existing) && ($existing['href'] ?? null) === '/blog') {
                $at = $n + 1;
                break;
            }
        }

        array_splice($links, $at, 0, [$link]);
        $columns[$target]['links'] = $links;

        $section->update(['content' => array_values($columns)]);

        return 'link added to Company column';
    }

    /** True when any link anywhere in the structure already points at the page. */
    private function contains(mixed $node): bool
    {
        if (! is_array($node)) {
            return false;
        }

        if (($node['href'] ?? null) === self::HREF) {
            return true;
        }

        foreach ($node as $child) {
            if ($this->contains($child)) {
                return true;
            }
        }

        return false;
    }
}
