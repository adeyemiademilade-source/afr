<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Package orders (Engagements) get the same comment threads as
     * standalone service orders, so a comment now belongs to EITHER a
     * service order OR an engagement — exactly one is set (enforced in
     * the controllers). service_order_id becomes nullable for that.
     *
     * Uses Laravel's native ->change() (Laravel 11+, no doctrine/dbal).
     */
    public function up(): void
    {
        Schema::table('order_comments', function (Blueprint $table) {
            $table->foreignId('engagement_id')
                ->nullable()
                ->after('service_order_id')
                ->constrained('engagements')
                ->cascadeOnDelete();

            $table->unsignedBigInteger('service_order_id')->nullable()->change();

            $table->index(['engagement_id', 'target_type', 'target_key'], 'order_comments_engagement_target_index');
        });
    }

    public function down(): void
    {
        Schema::table('order_comments', function (Blueprint $table) {
            $table->dropIndex('order_comments_engagement_target_index');
            $table->dropConstrainedForeignId('engagement_id');
        });
    }
};
