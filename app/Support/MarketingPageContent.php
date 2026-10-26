<?php

namespace App\Support;

use App\Models\Page;

/**
 * Admin-editable copy for the public marketing pages other than the home page
 * (see HomePageContent): button/label text, empty states, FAQs, step lists,
 * "how it works" blocks and so on that used to be hardcoded in the page
 * components. Defaults live in database/seeders/page_content/marketing_extras.json
 * and mirror the fallbacks inside each page component exactly, so a site renders
 * the same before and after.
 *
 * ensure() is additive and safe to run repeatedly: it creates a missing page
 * (only for pages that have a "page" block in the JSON), creates a missing
 * section, and adds keys a section doesn't have yet. It never overwrites a
 * value an admin has edited. A section marked mode "extend" is only topped up
 * when it already exists (e.g. extra keys on an existing hero) and is never
 * created on its own.
 */
class MarketingPageContent
{
    /** @return array<string, array{page?: array, sections: array}> */
    public static function defaults(): array
    {
        $path = database_path('seeders/page_content/marketing_extras.json');

        return is_file($path) ? (json_decode(file_get_contents($path), true) ?? []) : [];
    }

    /**
     * @return array<string, array<string, string>> page slug => section key => created|updated|unchanged|skipped
     */
    public static function ensure(): array
    {
        $report = [];

        foreach (self::defaults() as $slug => $spec) {
            $page = Page::withTrashed()->where('slug', $slug)->first();

            // Deleted on purpose by an admin: leave it deleted.
            if ($page?->trashed()) {
                continue;
            }

            if (! $page) {
                if (empty($spec['page'])) {
                    // Not seeded yet; PageContentSeeder creates it, then calls ensure() again.
                    continue;
                }

                $page = Page::create($spec['page'] + ['slug' => $slug, 'is_published' => true]);
            }

            foreach ($spec['sections'] as $key => $def) {
                $section = $page->sections()->where('key', $key)->first();

                if (! $section) {
                    if (($def['mode'] ?? 'ensure') === 'extend') {
                        $report[$slug][$key] = 'skipped';

                        continue;
                    }

                    $page->sections()->create([
                        'key' => $key,
                        'type' => $def['type'],
                        'content' => $def['content'],
                        'sort_order' => $def['order'] ?? 0,
                        'is_active' => true,
                    ]);
                    $report[$slug][$key] = 'created';

                    continue;
                }

                $current = $section->content;

                // List-style sections (arrays of items) can't take extra keys.
                if (! is_array($current) || ($current !== [] && array_is_list($current))) {
                    $report[$slug][$key] = 'skipped';

                    continue;
                }

                $missing = array_diff_key($def['content'], $current);

                if ($missing === []) {
                    $report[$slug][$key] = 'unchanged';

                    continue;
                }

                $section->update(['content' => $current + $missing]);
                $report[$slug][$key] = 'updated';
            }
        }

        return $report;
    }
}
