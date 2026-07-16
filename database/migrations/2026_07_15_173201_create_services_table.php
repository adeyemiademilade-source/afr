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
        Schema::create('services', function (Blueprint $table) {
            $table->id();

            // Human-friendly reference, e.g. "SVC-001".
            $table->string('reference')->unique();

            // Mirrors the service_type enum on packages so a service can be
            // grouped/filtered the same way (nullable since some services,
            // e.g. add-ons, don't map cleanly to a single registration type).
            $table->enum('service_type', [
                'business_name',
                'private_ltd',
                'plc',
                'llp',
                'ngo_trustee',
                'trademark',
                'reservation',
                'tin_vat',
                'annual_return',
                'branding',
                'virtual_address',
                'digital_marketing',
                'others',
            ])->nullable();

            // e.g. "CAC Name Search", "Memorandum & Articles Drafting",
            // "SCUML Registration", "1 Year Free Domain".
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();

            // Standalone price for this service when purchased/displayed
            // on its own (packages may override this via the pivot table).
            $table->decimal('price', 12, 2);

            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);

            $table->timestamps();
            $table->softDeletes();

            $table->index('service_type');
            $table->index(['service_type', 'is_active']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('services');
    }
};
