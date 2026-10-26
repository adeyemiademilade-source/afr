<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Registers the 'accounting' module on databases that already exist
     * (ModuleSeeder only runs on fresh installs / manual re-seeds). Admin-only
     * to start with — grant it to staff at /admin/roles if wanted. Leaves an
     * existing row alone so a roles change made there isn't overwritten.
     */
    public function up(): void
    {
        if (! DB::table('modules')->where('key', 'accounting')->exists()) {
            DB::table('modules')->insert([
                'key' => 'accounting',
                'label' => 'Accounting',
                'description' => 'Income, vendor payouts, expenses, profit & loss and the money ledger.',
                'route_name' => 'admin.accounting.index',
                'roles' => json_encode(['admin']),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        Cache::forget('modules:all');
    }

    public function down(): void
    {
        DB::table('modules')->where('key', 'accounting')->delete();
        Cache::forget('modules:all');
    }
};
