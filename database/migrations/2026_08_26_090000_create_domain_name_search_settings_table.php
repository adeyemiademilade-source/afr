<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Mirrors cac_name_search_settings — a dedicated single-row table
     * rather than a generic settings store, same reasoning as that
     * migration. 'driver' is one of 'namecheap', 'smartweb', or 'both'
     * (both = auto-route per TLD via CombinedDomainNameSearchService).
     */
    public function up(): void
    {
        Schema::create('domain_name_search_settings', function (Blueprint $table) {
            $table->id();
            $table->string('driver')->default('both'); // 'namecheap' | 'smartweb' | 'both'
            $table->timestamps();
        });

        // Seed the single settings row immediately so the app never has to
        // handle a "no row yet" case at runtime.
        \DB::table('domain_name_search_settings')->insert([
            'driver' => config('services.domain_name_search.driver', 'both'),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('domain_name_search_settings');
    }
};
