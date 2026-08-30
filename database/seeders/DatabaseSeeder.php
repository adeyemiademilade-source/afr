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
            // Must run after both of the above — populates intake_schema
            // on ServiceType rows that ServiceSeeder's rows already
            // reference. Built earlier this session but never registered
            // here until now (see the service-order unification design doc).
            ServiceTypeIntakeSchemaSeeder::class,
            // Must run after ServiceSeeder (needs its rows to exist by
            // slug) and doesn't strictly need to run after
            // ServiceTypeIntakeSchemaSeeder, but sits right after it
            // since both populate intake schemas and this one's the
            // per-service exception list to that one's per-type default.
            // Also sets search_override for the one service that needs
            // it — see its own doc comment for which services and why.
            ServiceIntakeSchemaOverridesSeeder::class,
            AdvisorSeeder::class,
            PackageSeeder::class,
            DomainTldPriceSeeder::class,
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