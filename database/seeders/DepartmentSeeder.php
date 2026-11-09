<?php

namespace Database\Seeders;

use App\Models\Department;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DepartmentSeeder extends Seeder
{
    /**
     * Kept in step with database/seeders/page_content/team_departments.json
     * (the marketing "Our Team" page filter list) minus its "All" entry,
     * plus a couple of internal-only departments that don't need a public
     * team page presence.
     */
    public function run(): void
    {
        $departments = [
            'Leadership',
            'Corporate Services',
            'Compliance',
            'Advisory',
            'Client Success',
            'Technology',
            'Creative',
            'Operations',
        ];

        foreach ($departments as $index => $name) {
            Department::updateOrCreate(
                ['slug' => Str::slug($name)],
                ['name' => $name, 'sort_order' => $index, 'is_active' => true, 'accepts_tickets' => $name !== 'Leadership']
            );
        }
    }
}
