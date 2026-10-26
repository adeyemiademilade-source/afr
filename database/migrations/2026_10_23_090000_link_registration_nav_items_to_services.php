<?php

use App\Models\Page;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Old "/business-registration#anchor" -> the service whose detail page each
     * "Formation packages" registration item should open (slugs are
     * Str::slug() of the names in ServiceSeeder).
     */
    private const LINKS = [
        '/business-registration#business-name' => '/services/business-name-registration-filing',
        '/business-registration#private-ltd' => '/services/private-ltd-incorporation-filing',
        '/business-registration#plc' => '/services/plc-incorporation-filing',
        '/business-registration#reservation' => '/services/name-reservation-60-days',
        '/business-registration#llp' => '/services/llp-registration-filing',
        '/business-registration#ngo' => '/services/incorporated-trustees-registration-filing',
        '/business-registration#trademark' => '/services/trademark-registration-filing',
        '/business-registration#tin-vat' => '/services/tin-registration',
    ];

    /**
     * Updates the saved Site Header nav (Admin > Website Pages > Site Header)
     * so the registration items link straight to their service pages.
     *
     * Only a link that still has its original anchor value is changed — one an
     * admin already pointed somewhere else is left alone. The header also
     * resolves the old anchors to the same services at render time, so this is
     * about making the saved content (and what the admin editor shows) match.
     */
    public function up(): void
    {
        $section = Page::where('slug', 'site-header')->first()
            ?->sections()->where('key', 'nav_items')->first();

        if (! $section || ! is_array($section->content)) {
            return;
        }

        $changed = false;

        $items = array_map(function ($item) use (&$changed) {
            if (! is_array($item) || ! isset($item['groups']) || ! is_array($item['groups'])) {
                return $item;
            }

            $item['groups'] = array_map(function ($group) use (&$changed) {
                if (! is_array($group) || ! isset($group['items']) || ! is_array($group['items'])) {
                    return $group;
                }

                $group['items'] = array_map(function ($link) use (&$changed) {
                    if (is_array($link) && isset($link['href'], self::LINKS[$link['href']])) {
                        $link['href'] = self::LINKS[$link['href']];
                        $changed = true;
                    }

                    return $link;
                }, $group['items']);

                return $group;
            }, $item['groups']);

            return $item;
        }, $section->content);

        if ($changed) {
            $section->update(['content' => $items]);
        }
    }

    public function down(): void
    {
        // Intentionally empty — the header also understands the old anchors.
    }
};
