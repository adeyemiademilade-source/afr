<?php

namespace Database\Seeders;

use App\Models\ServiceType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class ServiceTypeSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * The first block is the original registration-type catalogue.
     * The second block is the corporate-services catalogue from
     * resources/js/components/nav/service-drop-down.jsx — "Branding" and
     * "Digital Marketing" already exist above, so updateOrCreate() (keyed
     * on slug) reuses those two rows instead of duplicating them.
     */
    public function run(): void
    {
        $types = [
            'Business Name',
            'Private Limited Company',
            'Public Limited Company',
            'Limited Liability Partnership',
            'Incorporated Trustees (NGO)',
            'Trademark',
            'Name Reservation',
            'TIN / VAT',
            'Branding',
            'Virtual Address',
            'Digital Marketing',

            // Split out of 'Branding' — see ServiceSeeder's domain-hosting
            // block and ServiceIntakeSchemaOverridesSeeder's docblock for
            // why (domain-search-by-default and logo/brand intake
            // questions were both leaking onto services that have
            // nothing to do with branding). Placed right after Digital
            // Marketing rather than appended at the end, so it sits near
            // its two closest siblings in sort_order/admin listings.
            'Domain & Hosting',

            // --- corporate services catalogue (service-drop-down.jsx) ---
            'Address',
            'HR Operations',
            'Accounting',
            'Corporate Secretarial',
            'Tax Advisory & Regularization',
            'Corporate Banking',
            'Intellectual Property Protection',
            'Data Protection & Governance',
            'Export Licence',
            'Free Trade Enterprise',
            'Compliance, License & Regulatory',

            // Business Technology and Business Growth & Advisory services
            // (DASformation_Services_Business_Phases.docx) had no type at all.
            'Business Technology',
            'Business Growth & Advisory',
        ];

        foreach ($types as $index => $name) {
            // withTrashed(): a type deleted in admin still owns its unique slug,
            // so a plain updateOrCreate would try to insert it again and fail.
            $type = ServiceType::withTrashed()->updateOrCreate(
                ['slug' => Str::slug($name)],
                [
                    'name' => $name,
                    'is_active' => true,
                    'sort_order' => $index,
                ]
            );

            if ($type->trashed()) {
                $type->restore();
            }

            ServiceCatalogueReplaceSeeder::keepType($type);
        }
    }
}