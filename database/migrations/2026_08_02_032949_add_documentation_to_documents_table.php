<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Documents were engagement-only. The unified service-order flow needs
     * documents attachable to a standalone ServiceOrder too, so this swaps
     * the single engagement_id FK for a polymorphic documentable pair.
     * Pre-launch, no live rows — straight swap, no backfill needed.
     */
    public function up(): void
    {
        Schema::table('documents', function (Blueprint $table) {
            $table->nullableMorphs('documentable', 'documents_documentable_index');
        });

        Schema::table('documents', function (Blueprint $table) {
            $table->dropForeign(['engagement_id']);
            $table->dropColumn('engagement_id');
        });
    }

    public function down(): void
    {
        Schema::table('documents', function (Blueprint $table) {
            $table->foreignId('engagement_id')
                ->nullable()
                ->after('client_id')
                ->constrained('engagements')
                ->nullOnDelete();
        });

        Schema::table('documents', function (Blueprint $table) {
            $table->dropIndex('documents_documentable_index');
            $table->dropColumn(['documentable_type', 'documentable_id']);
        });
    }
};