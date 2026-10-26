<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Mirrors 2026_09_12_000000_add_document_to_vendors_table: one uploaded
     * credential per advisor (CV, professional certification, licence) that
     * admin reads before verifying the profile. Stored on the private
     * 'local' disk, never publicly linked — admin streams it back through
     * AdvisorController::document.
     *
     * Additive and nullable on purpose: advisors verified before this
     * migration stay verified and are not asked to re-upload.
     */
    public function up(): void
    {
        Schema::table('advisors', function (Blueprint $table) {
            $table->string('document_path')->nullable()->after('photo_url');
            $table->string('document_original_name')->nullable()->after('document_path');
        });
    }

    public function down(): void
    {
        Schema::table('advisors', function (Blueprint $table) {
            $table->dropColumn(['document_path', 'document_original_name']);
        });
    }
};
