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
        Schema::create('package_service', function (Blueprint $table) {
            $table->id();

            $table->foreignId('package_id')
                ->constrained('packages')
                ->cascadeOnDelete();

            $table->foreignId('service_id')
                ->constrained('services')
                ->cascadeOnDelete();

            // Lets a package charge a different amount for this service than
            // its standalone `services.price` (e.g. bundled discount).
            // Null = use the service's own price when computing totals.
            $table->decimal('price_override', 12, 2)->nullable();

            // How many units of this service are included (usually 1, but
            // useful for things like "3 free name reservations").
            $table->unsignedInteger('quantity')->default(1);

            // Display order of services within a single package's feature list.
            $table->unsignedInteger('sort_order')->default(0);

            $table->timestamps();

            $table->unique(['package_id', 'service_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('package_service');
    }
};
