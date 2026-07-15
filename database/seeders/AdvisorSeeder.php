<?php

namespace Database\Seeders;

use App\Models\Advisor;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdvisorSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $advisors = [
            ['title' => 'Head of Corporate Services',  'department' => 'Corporate Services', 'location' => 'Lagos', 'max_cases' => 20],
            ['title' => 'Senior Corporate Secretary',   'department' => 'Corporate Services', 'location' => 'Lagos', 'max_cases' => 20],
            ['title' => 'Compliance Officer',           'department' => 'Corporate Services', 'location' => 'Abuja', 'max_cases' => 15],
            ['title' => 'Director of Client Advisory',  'department' => 'Advisory',           'location' => 'Abuja', 'max_cases' => 12],
            ['title' => 'Head of Operations',           'department' => 'Operations',         'location' => 'Lagos', 'max_cases' => 20],
        ];

        foreach ($advisors as $i => $data) {
            $user = User::factory()->create([
                // Adjust 'role' to match your users table's role column/values.
                'role' => 'agent',
                'password' => Hash::make('password'),
            ]);

            Advisor::create(array_merge($data, [
                'reference' => sprintf('ADV-%03d', $i + 1),
                'user_id' => $user->id,
                'status' => 'active',
            ]));
        }
    }
}
