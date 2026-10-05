<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vendors', function (Blueprint $table) {
            // A single uploaded file per vendor (CV, certification, or
            // similar credential) — same storage pattern as Document::
            // path on the 'local' disk plus the original filename for
            // display/download, but a plain column here rather than a
            // polymorphic Document row since a vendor only ever needs one
            // of these at a time and it isn't part of the client-facing
            // document-review workflow.
            $table->string('document_path')->nullable()->after('notes');
            $table->string('document_original_name')->nullable()->after('document_path');
        });
    }

    public function down(): void
    {
        Schema::table('vendors', function (Blueprint $table) {
            $table->dropColumn(['document_path', 'document_original_name']);
        });
    }
};
