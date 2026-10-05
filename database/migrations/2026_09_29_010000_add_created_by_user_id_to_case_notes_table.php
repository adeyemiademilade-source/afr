<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Lets admin add a case note too, alongside the assigned advisor's own
     * — see Admin\EngagementController::addNote(). created_by (advisors.id)
     * was NOT NULL, but not every admin account has an advisors row to
     * satisfy that FK; an admin-authored note sets created_by_user_id
     * instead and leaves created_by null. Exactly one of the two is set
     * on any given row going forward.
     *
     * Raw ALTER COLUMN (not Blueprint::change()) to drop the NOT NULL,
     * matching the existing convention in this codebase for avoiding
     * doctrine/dbal — see
     * 2026_07_15_193000_make_package_id_nullable_on_virtual_address_orders_table.
     */
    public function up(): void
    {
        DB::statement('ALTER TABLE case_notes ALTER COLUMN created_by DROP NOT NULL');

        Schema::table('case_notes', function (Blueprint $table) {
            $table->foreignId('created_by_user_id')
                ->nullable()
                ->after('created_by')
                ->constrained('users')
                ->nullOnDelete();
        });
    }

    /**
     * Only safe to run if no row currently has a null created_by (i.e. no
     * admin-authored notes exist yet) — same caveat as the migration this
     * one's up() pattern is borrowed from.
     */
    public function down(): void
    {
        Schema::table('case_notes', function (Blueprint $table) {
            $table->dropConstrainedForeignId('created_by_user_id');
        });

        DB::statement('ALTER TABLE case_notes ALTER COLUMN created_by SET NOT NULL');
    }
};
