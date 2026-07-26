<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            ModuleSeeder::class,
            UserSeeder::class,
            ClientSeeder::class,
            ServiceTypeSeeder::class,
            ServiceSeeder::class,
            AdvisorSeeder::class,
            PackageSeeder::class,
            EngagementSeeder::class,
            BrandingOrderSeeder::class,
            LocationSeeder::class,
            VirtualAddressOrderSeeder::class,
            DigitalMarketingOrderSeeder::class,
            DocumentSeeder::class,
            PaymentSeeder::class,
            ComplianceObligationSeeder::class,
        ]);
    }
}
