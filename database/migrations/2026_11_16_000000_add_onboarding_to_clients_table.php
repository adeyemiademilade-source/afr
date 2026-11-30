<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Audit trail for clients an admin onboarded by hand (Admin > Clients >
     * Add new client): who created the account, when, and when the welcome
     * email last went out. All nullable — self-registered clients have none
     * of these.
     */
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->foreignId('onboarded_by_user_id')
                ->nullable()
                ->after('advisor_id')
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamp('onboarded_at')->nullable()->after('onboarded_by_user_id');
            $table->timestamp('welcome_sent_at')->nullable()->after('onboarded_at');
        });
    }

    public function down(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->dropConstrainedForeignId('onboarded_by_user_id');
            $table->dropColumn(['onboarded_at', 'welcome_sent_at']);
        });
    }
};
