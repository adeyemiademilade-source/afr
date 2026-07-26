<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Matches the "Adewale Okafor / Super Admin" profile shown in the
        // admin sidebar. Change the email/password before deploying anywhere
        // real.
        User::factory()->create([
            'name' => 'Adewale Okafor',
            'email' => 'admin@formation.ng',
            'phone' => '+2348012345678',
            'role' => 'admin',
            'password' => Hash::make('password'),
            'email_verified_at' => now(),
        ]);
    }
}