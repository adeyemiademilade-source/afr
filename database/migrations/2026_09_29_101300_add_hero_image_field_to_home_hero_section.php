<?php

use App\Models\Page;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * One-time content backfill so the homepage hero's photo becomes
     * admin-editable (Admin > Website Pages > Home > Hero) without a
     * code deploy replacing it. FormationHero.jsx now reads
     * content.heroImage, falling back to the bundled
     * ../../../assets/img/right-img.png asset when it's blank — see
     * that component's `heroImage` line. The generic content editor
     * (isImageKey() in generic-content-editor.tsx) only renders a field
     * for a key that already exists in the section's stored JSON, so
     * databases seeded before this change need that key added directly.
     *
     * PageContentSeeder now seeds 'heroImage' => '' for fresh installs,
     * but re-running the seeder against an existing database would
     * overwrite the whole hero section's content — including any real
     * copy an admin has since edited (see PageContentSeeder::section(),
     * which replaces `content` wholesale on updateOrCreate). This
     * migration instead merges just the one missing key into whatever
     * content is already there, admin edits included, and does nothing
     * if the key is already present (e.g. a fresh install that ran the
     * updated seeder).
     */
    public function up(): void
    {
        $page = Page::where('slug', 'home')->first();

        if (! $page) {
            return;
        }

        $section = $page->sections()->where('key', 'hero')->first();

        if (! $section) {
            return;
        }

        $content = $section->content ?? [];

        if (array_key_exists('heroImage', $content)) {
            return;
        }

        $content['heroImage'] = '';

        $section->update(['content' => $content]);
    }

    /**
     * Content backfill only — intentionally not reversed, since doing so
     * could delete a real photo an admin has since uploaded rather than
     * just the blank value this migration itself set.
     */
    public function down(): void
    {
        //
    }
};
