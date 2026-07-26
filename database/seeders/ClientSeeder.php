<?php

namespace Database\Seeders;

use App\Models\Client;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class ClientSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $locations = ['Lagos', 'Abuja', 'Port Harcourt', 'Ibadan', 'Kano', 'Enugu'];
        $kycStatuses = ['pending', 'submitted', 'verified', 'rejected'];
        $ltvOptions = [0, 15000, 55000, 65000, 85000, 90000, 130000, 205000];

        for ($i = 1; $i <= 20; $i++) {
            $user = User::factory()->create([
                // Adjust 'role' to match your users table's role column/values.
                'role' => 'client',
                'password' => Hash::make('password'),
            ]);

            Client::create([
                'reference' => sprintf('CLT-%03d', $i),
                'user_id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => '+234 ' . fake()->numerify('8## ### ####'),
                'location' => fake()->randomElement($locations),
                'kyc_status' => fake()->randomElement($kycStatuses),
                'lifetime_value' => fake()->randomElement($ltvOptions),
            ]);
        }
    }
}
