<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Required documents (from ServiceType.intake_required_documents)
     * already carry a human label via their `type`/schema entry — this
     * is for client-added optional documents in the wizard's document
     * step, which have no predefined schema entry and need a free-text
     * description so admin can tell what they are.
     */
    public function up(): void
    {
        Schema::table('documents', function (Blueprint $table) {
            $table->text('description')->nullable()->after('type');
        });
    }

    public function down(): void
    {
        Schema::table('documents', function (Blueprint $table) {
            $table->dropColumn('description');
        });
    }
};