<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('kyc_verifications') || Schema::hasColumn('kyc_verifications', 'raw_response')) {
            return;
        }

        Schema::table('kyc_verifications', function (Blueprint $table) {
            // Encrypted JSON: the provider's reply as received (BVN/NIN), or the
            // details the operator recorded from the JTB portal (TIN). Images
            // and the full identity number are removed before it is stored.
            $table->longText('raw_response')->nullable()->after('result');
        });
    }

    public function down(): void
    {
        if (Schema::hasColumn('kyc_verifications', 'raw_response')) {
            Schema::table('kyc_verifications', function (Blueprint $table) {
                $table->dropColumn('raw_response');
            });
        }
    }
};
