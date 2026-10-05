<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Per-service content for the full-length service-detail page
     * redesign (see dasformation-handover-service-detail-pages.md):
     * {"benefits": [{"title": "...", "body": "..."}, ...],
     *  "faqs": [{"q": "...", "a": "..."}, ...]}.
     *
     * Same raw-JSON-textarea, "only validate that it parses" convention
     * already used for intake_schema/search_override on this table (see
     * Admin\ServiceController::validJsonRule()/decodeIntakeSchema()) —
     * reused here rather than inventing a new pattern. Nullable: a
     * service with no page_extras just renders without the benefits
     * grid / FAQ accordion sections on its detail page (both are
     * conditional on the relevant key being present and non-empty). The
     * page's 3-step process block is generic across every service and
     * needs no data at all, so it isn't part of this column.
     */
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->json('page_extras')->nullable()->after('detailed_description');
        });
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropColumn('page_extras');
        });
    }
};
