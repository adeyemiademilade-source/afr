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
        Schema::create('packages', function (Blueprint $table) {
            $table->id();

            // Human-friendly reference, e.g. "PKG-001".
            $table->string('reference')->unique();

            // Mirrors the full engagements.type list (registration types plus
            // branding, virtual_address, digital_marketing).
            $table->enum('service_type', [
                'business_name',
                'private_ltd',
                'plc',
                'llp',
                'ngo_trustee',
                'trademark',
                'reservation',
                'tin_vat',
                'branding',
                'virtual_address',
                'digital_marketing',
            ]);

            // e.g. "Private Limited Company Registration", "Full Brand Kit",
            // "Annual Virtual Address (Lagos)", "Monthly SEO Package".
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();

            $table->decimal('price', 12, 2);

            // Unifies the plan/billing_cycle fields duplicated across
            // virtual_address_orders and digital_marketing_orders.
            $table->enum('billing_cycle', ['one_time', 'monthly', 'quarterly', 'annual'])
                ->default('one_time');

            // Bullet points of what's included, shown on a pricing page.
            $table->json('features')->nullable();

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
        Schema::dropIfExists('packages');
    }
};
