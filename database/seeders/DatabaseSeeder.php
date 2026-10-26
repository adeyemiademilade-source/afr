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
            // Marketing-page content (home/about/services/packages/team/
            // blog/faqs/contacts/business-registration/document-templates)
            // for the unified pages module. Independent of everything
            // else below — no FK dependency on users/clients/etc.
            PageContentSeeder::class,
            // Blog posts, business guides, and document template articles
            // — independent of PageContentSeeder (separate table), but
            // logically the same "marketing content" batch, so it sits
            // right after it.
            ArticleSeeder::class,
            UserSeeder::class,
            ClientSeeder::class,
            // Picklists used by the admin advisor/vendor onboarding forms
            // instead of raw text input — independent of everything else,
            // safe to run any time before AdvisorSeeder/VendorSeeder.
            JobTitleSeeder::class,
            DepartmentSeeder::class,
            VendorTypeSeeder::class,
            VendorCategorySeeder::class,
            // Replaces the whole service catalogue in the database with the
            // services defined by the seeders: runs ServiceTypeSeeder,
            // ServiceSeeder, ServicePhaseSeeder, ServiceTypePhaseSeeder,
            // ServiceCatalogueSyncSeeder, then the three intake seeders
            // (ServiceTypeIntakeSchemaSeeder, ServiceIntakeSchemaOverridesSeeder,
            // ServiceIntakeFormSeeder), and finally removes every service
            // that is not in them. See its own doc comment.
            ServiceCatalogueReplaceSeeder::class,
            AdvisorSeeder::class,
            PackageSeeder::class,
            DomainTldPriceSeeder::class,
            EngagementSeeder::class,
            BrandingOrderSeeder::class,
            LocationSeeder::class,
            VirtualAddressOrderSeeder::class,
            DigitalMarketingOrderSeeder::class,
            HostingServiceOrderSeeder::class,
            DocumentSeeder::class,
            PaymentSeeder::class,
            ComplianceObligationSeeder::class,
        ]);
    }
}