<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Per-package content for the public package-detail page (see
     * PackageDetailController / package-detail.tsx):
     * {"benefits": [{"title": "...", "body": "..."}, ...],
     *  "faqs": [{"q": "...", "a": "..."}, ...]}.
     *
     * Same shape and "only validate that it parses" convention as
     * services.page_extras (see 2026_09_25_020000_add_page_extras_to_services_table
     * and Admin\ServiceController::validJsonRule()/decodeJsonField()) —
     * reused here rather than inventing a new pattern, so the public
     * package-detail page's benefits grid / FAQ accordion sections work
     * exactly like the service-detail page's. Nullable: a package with
     * no page_extras just renders without those two sections (both are
     * conditional on the relevant key being present and non-empty). The
     * "what's included" list and price/savings panel need no data here
     * at all — they already read Package::services()/savings_amount/
     * savings_percent directly.
     */
    public function up(): void
    {
        Schema::table('packages', function (Blueprint $table) {
            $table->json('page_extras')->nullable()->after('turnaround_estimate');
        });
    }

    public function down(): void
    {
        Schema::table('packages', function (Blueprint $table) {
            $table->dropColumn('page_extras');
        });
    }
};
