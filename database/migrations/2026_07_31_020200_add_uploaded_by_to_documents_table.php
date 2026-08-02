<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('documents', function (Blueprint $table) {
            // Null = uploaded by the client via the portal.
            // Set   = uploaded by staff on the client's behalf via admin
            //         (same shape as the existing reviewed_by column —
            //         both point at advisors.id).
            $table->foreignId('uploaded_by')
                ->nullable()
                ->after('rejection_reason')
                ->constrained('advisors')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('documents', function (Blueprint $table) {
            $table->dropConstrainedForeignId('uploaded_by');
        });
    }
};