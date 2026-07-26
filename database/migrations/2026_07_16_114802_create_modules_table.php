<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('modules', function (Blueprint $table) {
            $table->id();

            // Matches the route-middleware parameter, e.g. 'module:clients'
            // and the URL segment under /admin.
            $table->string('key')->unique();

            $table->string('label');
            $table->string('description')->nullable();

            // The index route name for this module, e.g. 'admin.clients.index'.
            // Lets the per-role dashboards build working links without
            // hardcoding a route-name lookup table in PHP or TS.
            $table->string('route_name');

            // Which roles can access this module. Always includes 'admin' —
            // enforced at the application layer, not the database — since
            // admin bypasses this check entirely and should never be
            // removable from it in the first place.
            $table->json('roles');

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('modules');
    }
};
