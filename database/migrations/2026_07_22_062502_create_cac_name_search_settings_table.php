<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A dedicated single-row table rather than a generic key-value
     * "settings" table, since this app doesn't appear to have one already
     * — if you do have a generic settings/config store elsewhere, it's
     * probably cleaner to fold `driver` into that instead and drop this
     * table.
     */
    public function up(): void
    {
        Schema::create('cac_name_search_settings', function (Blueprint $table) {
            $table->id();
            $table->string('driver')->default('prembly'); // 'prembly' | 'mono'
            $table->timestamps();
        });

        // Seed the single settings row immediately so the app never has to
        // handle a "no row yet" case at runtime.
        \DB::table('cac_name_search_settings')->insert([
            'driver' => config('services.cac_name_search.driver', 'prembly'),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('cac_name_search_settings');
    }
};