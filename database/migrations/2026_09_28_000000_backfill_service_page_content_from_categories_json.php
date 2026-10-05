<?php

use App\Models\Service;
use App\Models\ServiceType;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * One-time content backfill for the /services page's move to being
     * fully catalog-driven (see services.tsx's buildCategoriesFromCatalog()
     * docblock). That page used to render its category overview text and
     * each service's icon/"what you get" bullets from a hand-written JSON
     * blob (database/seeders/page_content/services_categories.json,
     * seeded into the pages table by PageContentSeeder). It now reads
     * that same content straight off ServiceType::description and
     * Service::icon/page_extras instead, so an admin only has to edit a
     * service or category once (Admin > Services / Admin > Service
     * Types) for both /services and /services/{slug} to reflect it.
     *
     * This migration copies that existing hand-written copy into the two
     * columns it now needs to live in, so the switch doesn't blank out
     * every category overview and bullet list on deploy. It only fills
     * in what's currently empty — a service that already has real
     * page_extras (e.g. the premium "Professional Logo Design" tier
     * seeded with its own benefits/faqs) keeps that content untouched
     * rather than being overwritten with the flatter JSON copy. Category
     * titles match ServiceType::name exactly except one (the JSON's
     * "Corporate Banking Integration" vs the seeded "Corporate Banking"),
     * handled via $titleAliases below.
     *
     * Encoding note: the seed copy contains the naira sign (₦). A
     * Postgres database created with a non-UTF8 server encoding (the
     * default on some Windows installs is WIN1252) can't store that
     * character in a text column and rejects the whole update. So when
     * the server encoding isn't UTF8, text is made storable first (₦
     * becomes "NGN "). On a UTF8 database — including any properly
     * created production database — the text is stored exactly as written.
     */
    public function up(): void
    {
        $storable = $this->textSanitizer();

        $path = database_path('seeders/page_content/services_categories.json');

        if (! file_exists($path)) {
            return;
        }

        $categories = json_decode(file_get_contents($path), true) ?? [];

        $titleAliases = [
            'Corporate Banking Integration' => 'Corporate Banking',
        ];

        foreach ($categories as $category) {
            $typeName = $titleAliases[$category['title']] ?? $category['title'];

            $serviceType = ServiceType::where('name', $typeName)->first();
            if ($serviceType && blank($serviceType->description) && filled($category['overview'] ?? null)) {
                $serviceType->update(['description' => $storable($category['overview'])]);
            }

            foreach ($category['services'] ?? [] as $item) {
                $service = Service::where('name', $item['title'])->first();
                if (! $service) {
                    continue;
                }

                $updates = [];

                if (blank($service->icon) && filled($item['icon'] ?? null)) {
                    $updates['icon'] = $storable($item['icon']);
                }

                if (blank($service->page_extras) && filled($item['includes'] ?? null)) {
                    $updates['page_extras'] = [
                        'benefits' => array_map(
                            fn ($title) => ['title' => $storable($title), 'body' => ''],
                            $item['includes']
                        ),
                    ];
                }

                if ($updates) {
                    $service->update($updates);
                }
            }
        }
    }

    /**
     * Returns a closure that leaves text untouched on a UTF8 database
     * and otherwise converts it to something the server encoding can hold.
     */
    private function textSanitizer(): \Closure
    {
        $encoding = 'UTF8';

        if (DB::connection()->getDriverName() === 'pgsql') {
            $encoding = strtoupper((string) (DB::selectOne('show server_encoding')->server_encoding ?? 'UTF8'));
        }

        if ($encoding === 'UTF8') {
            return fn (string $text): string => $text;
        }

        return function (string $text): string {
            $text = str_replace('₦', 'NGN ', $text);

            // Anything else the server encoding can't represent becomes '?'
            // rather than failing the whole migration.
            return mb_convert_encoding(mb_convert_encoding($text, 'Windows-1252', 'UTF-8'), 'UTF-8', 'Windows-1252');
        };
    }

    public function down(): void
    {
        // Content backfill only — intentionally not reversed, since doing
        // so could delete real admin edits made after this ran rather
        // than just the values this migration itself set.
    }
};
