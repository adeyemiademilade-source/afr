<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->string('payable_type')->nullable()->after('client_id');
            $table->unsignedBigInteger('payable_id')->nullable()->after('payable_type');
            $table->index(['payable_type', 'payable_id']);
        });

        // Backfill from whichever direct-FK columns exist before dropping them.
        if (Schema::hasColumn('payments', 'engagement_id')) {
            DB::table('payments')->whereNotNull('engagement_id')->update([
                'payable_type' => \App\Models\Engagement::class,
                'payable_id' => DB::raw('engagement_id'),
            ]);
        }

        if (Schema::hasColumn('payments', 'branding_order_id')) {
            DB::table('payments')->whereNotNull('branding_order_id')->update([
                'payable_type' => \App\Models\BrandingOrder::class,
                'payable_id' => DB::raw('branding_order_id'),
            ]);
        }

        Schema::table('payments', function (Blueprint $table) {
            if (Schema::hasColumn('payments', 'engagement_id')) {
                $table->dropConstrainedForeignId('engagement_id');
            }
            if (Schema::hasColumn('payments', 'branding_order_id')) {
                $table->dropConstrainedForeignId('branding_order_id');
            }
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->foreignId('engagement_id')->nullable()->constrained('engagements')->nullOnDelete();
            $table->foreignId('branding_order_id')->nullable()->constrained('branding_orders')->nullOnDelete();
        });

        DB::table('payments')->where('payable_type', \App\Models\Engagement::class)
            ->update(['engagement_id' => DB::raw('payable_id')]);
        DB::table('payments')->where('payable_type', \App\Models\BrandingOrder::class)
            ->update(['branding_order_id' => DB::raw('payable_id')]);

        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn(['payable_type', 'payable_id']);
        });
    }
};