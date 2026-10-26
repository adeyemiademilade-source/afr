<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Registers the 'kyc-verifications' module on databases that already
     * exist (ModuleSeeder only runs on fresh installs / manual re-seeds).
     * Admin, staff and advisors (role 'agent') get it. An advisor only ever
     * sees the checks they ran themselves — the controller scopes that, not
     * the module. Leaves an existing row alone so a roles change made at
     * /admin/roles isn't overwritten.
     */
    public function up(): void
    {
        if (! DB::table('modules')->where('key', 'kyc-verifications')->exists()) {
            DB::table('modules')->insert([
                'key' => 'kyc-verifications',
                'label' => 'KYC Verification',
                'description' => 'Check a BVN, NIN or TIN. Advisors see only the checks they ran.',
                'route_name' => 'admin.kyc-verifications.index',
                'roles' => json_encode(['admin', 'staff', 'agent']),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        Cache::forget('modules:all');
    }

    public function down(): void
    {
        DB::table('modules')->where('key', 'kyc-verifications')->delete();
        Cache::forget('modules:all');
    }
};
