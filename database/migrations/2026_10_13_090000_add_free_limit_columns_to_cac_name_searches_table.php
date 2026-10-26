<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cac_name_searches', function (Blueprint $table) {
            // Anonymous id from the long-lived `cac_visitor` cookie, so a
            // guest's free searches are counted per browser (and carried over
            // to their account once they sign up / log in).
            $table->string('visitor_token', 64)->nullable()->after('ip_address')->index();

            // 'public'   = the free marketing search (hero, business-registration
            //              page) — counts toward the free limit.
            // 'checkout' = the order wizard's name step — never blocked by the
            //              free limit (the guest is mid-purchase), only by a
            //              generous daily cap.
            // Null on rows logged before this column existed, so they count
            // toward neither (an existing client isn't suddenly locked out).
            $table->string('source', 16)->nullable()->after('visitor_token');
        });
    }

    public function down(): void
    {
        Schema::table('cac_name_searches', function (Blueprint $table) {
            $table->dropIndex(['visitor_token']);
            $table->dropColumn(['visitor_token', 'source']);
        });
    }
};
