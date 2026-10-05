<?php

use App\Models\Page;
use App\Support\AuthPageContent;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Adds the forgot-password, reset-password, verify-email,
     * two-factor-challenge and confirm-password screens to the admin
     * Pages module so their copy is editable. Insert-only — existing rows
     * and their admin edits are left alone.
     */
    public function up(): void
    {
        AuthPageContent::ensureRows(AuthPageContent::SECONDARY_PAGES);
    }

    public function down(): void
    {
        Page::withTrashed()->whereIn('slug', AuthPageContent::SECONDARY_PAGES)->get()->each->forceDelete();
    }
};
