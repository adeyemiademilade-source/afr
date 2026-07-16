<?php

namespace Database\Seeders;

use App\Models\Location;
use Illuminate\Database\Seeder;

class LocationSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $locations = [
            [
                'name' => 'Abuja Central Business Hub',
                'address_line' => '12 Aguiyi Ironsi Street, Maitama',
                'city' => 'Abuja',
                'state' => 'FCT',
                'country' => 'Nigeria',
                'postal_code' => '900271',
                'capacity' => 250,
                'is_active' => true,
            ],
            [
                'name' => 'Lagos Victoria Island Office',
                'address_line' => '48 Adeola Odeku Street',
                'city' => 'Lagos',
                'state' => 'Lagos',
                'country' => 'Nigeria',
                'postal_code' => '106104',
                'capacity' => 400,
                'is_active' => true,
            ],
            [
                'name' => 'Port Harcourt Business Centre',
                'address_line' => '15 Aba Road',
                'city' => 'Port Harcourt',
                'state' => 'Rivers',
                'country' => 'Nigeria',
                'postal_code' => '500272',
                'capacity' => 150,
                'is_active' => true,
            ],
            [
                'name' => 'Kano Trade Office',
                'address_line' => '7 Zoo Road',
                'city' => 'Kano',
                'state' => 'Kano',
                'country' => 'Nigeria',
                'postal_code' => '700223',
                'capacity' => 100,
                'is_active' => false,
                'notes' => 'Temporarily closed for renovation.',
            ],
        ];

        foreach ($locations as $location) {
            Location::updateOrCreate(
                ['name' => $location['name']],
                $location
            );
        }
    }
}
