<?php

namespace Database\Seeders;

use App\Models\Page;
use App\Support\SharedCatalog;
use Illuminate\Database\Seeder;

/**
 * Adds the "Become a Vendor" (/become-a-vendor) link to the saved site footer
 * on databases that already exist, in the "Company" column right after
 * "Knowledge Base".
 *
 * PageContentSeeder already contains the link for fresh installs, but it
 * replaces the whole footer, which would wipe edits made in Website pages.
 * This seeder only inserts the link when it is missing, changes nothing
 * else, and can be run as often as you like:
 *
 *     php artisan db:seed --class=VendorRegistrationLinkSeeder
 */
class VendorRegistrationLinkSeeder extends Seeder
{
    private const HREF = '/become-a-vendor';

    public function run(): void
    {
        $result = $this->addToFooter();

        SharedCatalog::flush();

        $this->command?->info("Footer: {$result}.");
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

        // Right after the Knowledge Base link when there is one, else at the end.
        $at = count($links);
        foreach ($links as $n => $existing) {
            if (is_array($existing) && ($existing['href'] ?? null) === '/knowledge-base') {
                $at = $n + 1;
                break;
            }
        }

        array_splice($links, $at, 0, [['label' => 'Become a Vendor', 'href' => self::HREF]]);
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
