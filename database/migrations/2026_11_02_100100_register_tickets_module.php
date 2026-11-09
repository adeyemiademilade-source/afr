<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Registers the 'tickets' module on databases that already exist
     * (ModuleSeeder only runs on fresh installs / manual re-seeds). Admin,
     * staff and advisors (role 'agent') get it; what each of them can see
     * inside it is scoped by department in the controller, not by the module.
     * Leaves an existing row alone so a roles change made at /admin/roles
     * isn't overwritten.
     *
     * Also switches ticketing off for the internal-only "Leadership"
     * department, which clients shouldn't be writing to.
     */
    public function up(): void
    {
        if (! DB::table('modules')->where('key', 'tickets')->exists()) {
            DB::table('modules')->insert([
                'key' => 'tickets',
                'label' => 'Support Tickets',
                'description' => 'Client support tickets sent to a department. Staff see their own departments\' tickets.',
                'route_name' => 'admin.tickets.index',
                'roles' => json_encode(['admin', 'staff', 'agent']),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        DB::table('departments')->where('slug', 'leadership')->update(['accepts_tickets' => false]);

        Cache::forget('modules:all');
    }

    public function down(): void
    {
        DB::table('modules')->where('key', 'tickets')->delete();
        Cache::forget('modules:all');
    }
};
