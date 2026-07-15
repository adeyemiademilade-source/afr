<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('clients', function (Blueprint $table) {
            $table->id();

            // Human-friendly reference shown in the admin UI, e.g. "CLT-001".
            $table->string('reference')->unique();

            // Links the CRM-side client record to the authenticated account used
            // to sign in / register on the public site. Nullable so a client can
            // be created by an advisor before the person has an account.
            $table->foreignId('user_id')
                ->nullable()
                ->unique()
                ->constrained('users')
                ->nullOnDelete();

            $table->string('name');
            $table->string('email')->unique();
            $table->string('phone')->nullable();

            // City/state shown in the clients list (e.g. "Lagos", "Abuja").
            $table->string('location')->nullable();

            // Mirrors KYC_META keys in the admin dashboard.
            $table->enum('kyc_status', ['pending', 'submitted', 'verified', 'rejected'])
                ->default('pending');

            // Denormalized total spend ("LTV" column). Keep in sync from the
            // payments table (e.g. via a model observer) rather than trusting
            // this as the sole source of truth.
            $table->decimal('lifetime_value', 12, 2)->default(0);

            $table->timestamps();
            $table->softDeletes();

            $table->index('kyc_status');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('clients');
    }
};
