<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('documents', function (Blueprint $table) {
            // documents.uploaded_by points at advisors.id, so an admin who
            // has no advisor record uploads with uploaded_by = null — which
            // Document::source() reads as "uploaded by the client". This
            // records the staff user directly so every staff upload, admin
            // or advisor, is identifiable. Null on rows uploaded before
            // this migration (and on all client uploads).
            $table->foreignId('uploaded_by_user_id')
                ->nullable()
                ->after('uploaded_by')
                ->constrained('users')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('documents', function (Blueprint $table) {
            $table->dropConstrainedForeignId('uploaded_by_user_id');
        });
    }
};
