<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cac_name_searches', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            // Matches the frontend's ENTITY_TYPES ids (e.g. "business-name",
            // "private-ltd", "plc") — defaults to "business-name" when the
            // request didn't specify one.
            $table->string('entity_type')->default('business-name');
            $table->boolean('available')->nullable();
            $table->json('similar')->nullable();
            // Null when the Prembly call itself failed (502) rather than
            // returning a normal available/taken result.
            $table->boolean('succeeded')->default(true);
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('ip_address')->nullable();
            $table->timestamps();

            $table->index('name');
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cac_name_searches');
    }
};