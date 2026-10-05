<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Marks which checkout path created an Engagement. Until packages
     * could be added to the public cart, "no package_id" was enough to
     * tell a cart-checkout Engagement (pay first, intake afterward —
     * CartController::intake()) apart from a wizard one
     * (EngagementController::store(), intake collected up front). A cart
     * can now hold a package too, so package_id can't be that
     * discriminator any more; PaystackPaymentController::returnRoute()
     * reads this instead.
     *
     * Nullable, no backfill: null means "not created via the cart" for
     * wizard rows, and pre-existing cart rows (package_id null) are still
     * recognised by returnRoute()'s package_id fallback.
     */
    public function up(): void
    {
        Schema::table('engagements', function (Blueprint $table) {
            $table->string('source', 32)->nullable()->after('package_id');
        });
    }

    public function down(): void
    {
        Schema::table('engagements', function (Blueprint $table) {
            $table->dropColumn('source');
        });
    }
};
