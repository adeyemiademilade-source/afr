<?php

use App\Models\Page;
use App\Support\AuthPageContent;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Adds "login" and "register" to the admin Pages module (Admin >
     * Website Pages) so their headings, panel copy and form labels are
     * editable. Only creates rows that don't exist yet, so it's safe on
     * databases where an admin has already added them by hand.
     */
    public function up(): void
    {
        AuthPageContent::ensureRows(AuthPageContent::PAGES);
    }

    public function down(): void
    {
        Page::withTrashed()->whereIn('slug', AuthPageContent::PAGES)->get()->each->forceDelete();
    }
};
