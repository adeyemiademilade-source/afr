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
            // services in DASFORMATION_Service_Catalogue-new.docx (source of
            // truth): creates/updates every service in it, soft-deletes every
            // other service, then re-runs the intake seeders (type schemas,
            // per-service overrides, per-service forms). It supersedes
            // ServiceCatalogueReplaceSeeder, which rebuilt the catalogue from
            // ServiceSeeder and friends -- do not run both. See its own doc
            // comment.
            ServiceCatalogueDocumentSeeder::class,
            // Makes the website dropdown and the admin Services / Service Types
            // screens agree (restores/activates types still in use, types
            // type-less services, fills missing categories, clears the cache).
            // Keep it right after the catalogue seeders above.
            ServiceCatalogueReconcileSeeder::class,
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