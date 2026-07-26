<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Marketing-only metadata for the public packages page / pricing
     * section — none of this affects billing or the services pivot,
     * it's purely presentational and editable by admins.
     */
    public function up(): void
    {
        Schema::table('packages', function (Blueprint $table) {
            // Drives the "Most popular" badge and featured card styling.
            $table->boolean('is_featured')->default(false)->after('is_active');

            // Short italic line under the package name, e.g. "Launch legally, fast."
            $table->string('tagline')->nullable()->after('name');

            // Hero image for the package card. Nullable — the frontend
            // falls back to a plain gradient banner when this is empty.
            $table->string('photo_url')->nullable()->after('description');

            // Free-text estimate, e.g. "5–7 working days". Nullable — the
            // turnaround badge is simply omitted when not set.
            $table->string('turnaround_estimate')->nullable()->after('billing_cycle');
        });
    }

    public function down(): void
    {
        Schema::table('packages', function (Blueprint $table) {
            $table->dropColumn(['is_featured', 'tagline', 'photo_url', 'turnaround_estimate']);
        });
    }
};