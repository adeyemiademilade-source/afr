<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Guarded so the migration is re-runnable if the table already exists.
        if (Schema::hasTable('kyc_verifications')) {
            return;
        }

        // One row per BVN / NIN / TIN check run from /admin/kyc-verifications.
        //
        // The full identity number is NEVER stored: only a masked form for
        // display and a keyed hash (HMAC with the app key) so the same number
        // can be recognised again for result reuse. What the provider said
        // about the person (name, date of birth, ...) lives in the encrypted
        // `result` column, and the names/DOB the operator typed in to compare
        // against are encrypted in `submitted`.
        Schema::create('kyc_verifications', function (Blueprint $table) {
            $table->id();
            $table->string('type', 8)->index(); // bvn | nin | tin
            $table->string('identifier_masked', 32);
            $table->string('identifier_hash', 64)->index();
            $table->string('status', 24)->index(); // verified | not_found | failed | manual_valid | manual_invalid
            $table->string('provider', 24); // interswitch | jtb_portal
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('client_id')->nullable()->constrained('clients')->nullOnDelete();
            $table->text('submitted')->nullable(); // encrypted JSON: what the operator typed to compare against
            $table->text('result')->nullable(); // encrypted JSON: normalised details returned by the provider
            $table->json('matches')->nullable(); // {name: bool|null, dob: bool|null}
            $table->string('message')->nullable(); // provider message / reason, no personal data
            $table->unsignedSmallInteger('http_status')->nullable();
            $table->boolean('reused')->default(false); // answered from an earlier lookup, no API call made
            $table->timestamp('consent_confirmed_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kyc_verifications');
    }
};
