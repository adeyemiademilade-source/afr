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
        Schema::table('services', function (Blueprint $table) {
            $table->dropIndex(['service_type']);
            $table->dropIndex(['service_type', 'is_active']);
            $table->dropColumn('service_type');
        });

        Schema::table('services', function (Blueprint $table) {
            $table->foreignId('service_type_id')
                ->nullable()
                ->after('reference')
                ->constrained('service_types')
                ->nullOnDelete();

            $table->index(['service_type_id', 'is_active']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropIndex(['service_type_id', 'is_active']);
            $table->dropConstrainedForeignId('service_type_id');
        });

        Schema::table('services', function (Blueprint $table) {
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
            ])->nullable()->after('reference');

            $table->index('service_type');
            $table->index(['service_type', 'is_active']);
        });
    }
};
