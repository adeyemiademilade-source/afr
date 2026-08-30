<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('engagements', function (Blueprint $table) {
            // Free-text intake answers from the order wizard's package-
            // track questions step (see components/order-wizard.tsx),
            // rendered from the purchased Package's resolved
            // intake_questions — which, unlike a Service, a Package
            // always inherits from its mapped ServiceType, never
            // overrides itself (see Package::getIntakeQuestionsAttribute()
            // / Package::SERVICE_TYPE_SLUGS). { "<question_key>":
            // "<answer>", ... } — same "trust the JSON, degrade
            // gracefully" shape and trust level as
            // service_orders.details.answers (see
            // 2026_08_02_032703_add_details_to_service_orders_table),
            // just its own column here rather than folded into a
            // generic `details` blob, since Engagement has no such
            // column today and every other order-tracking concern that
            // used to live on Engagement was deliberately moved onto
            // ServiceOrder instead (see
            // 2026_08_03_114607_drop_order_tracking_columns_from_engagements_table).
            // Nullable: most packages have no intake_questions at all
            // (an empty ServiceType schema, or one with none), and even
            // a package that does have some may see every question left
            // blank.
            $table->json('answers')->nullable()->after('notes');
        });
    }

    public function down(): void
    {
        Schema::table('engagements', function (Blueprint $table) {
            $table->dropColumn('answers');
        });
    }
};
