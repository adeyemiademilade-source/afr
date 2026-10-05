<?php

namespace Database\Seeders;

use App\Models\JobTitle;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class JobTitleSeeder extends Seeder
{
    public function run(): void
    {
        $titles = [
            'Corporate Services Advisor',
            'Senior Corporate Services Advisor',
            'Compliance Advisor',
            'Head of Compliance',
            'Client Relationship Advisor',
            'Tax Advisory Consultant',
            'Company Secretarial Advisor',
            'Head of Corporate Services',
            'Business Registration Officer',
            'Onboarding Specialist',
            'Account Manager',
            'Team Lead, Advisory',
        ];

        foreach ($titles as $index => $name) {
            JobTitle::updateOrCreate(
                ['slug' => Str::slug($name)],
                ['name' => $name, 'sort_order' => $index, 'is_active' => true]
            );
        }
    }
}
