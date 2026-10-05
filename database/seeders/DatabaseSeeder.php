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
            HostingServiceOrderSeeder::class,
            DocumentSeeder::class,
            PaymentSeeder::class,
            ComplianceObligationSeeder::class,
        ]);
    }
}