<?php

namespace Database\Seeders;

use App\Models\Service;
use App\Models\ServiceType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class ServiceSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * Each entry carries `type_slug`, matched directly against
     * service_types.slug (see ServiceTypeSeeder) — replaces the old
     * enum-key + lookup-table indirection now that services.service_type
     * has been dropped in favour of the service_type_id FK.
     *
     * Prices below the "corporate services catalogue" divider are
     * placeholder estimates — no live pricing existed for these yet since
     * they were previously hardcoded copy in service-drop-down.jsx with no
     * price at all. Adjust via the admin services screen as needed.
     */
    public function run(): void
    {
        $typeIds = ServiceType::pluck('id', 'slug');

        $services = [
            // --- business_name ---
            [
                'type_slug' => 'business-name',
                'name' => 'CAC Name Search & Reservation',
                'description' => 'Availability check and reservation of your proposed business name with CAC.',
                'price' => 10000,
            ],
            [
                'type_slug' => 'business-name',
                'name' => 'Business Name Registration Filing',
                'description' => 'Preparation and filing of business name registration documents with CAC.',
                'price' => 25000,
            ],

            // --- private_ltd ---
            [
                'type_slug' => 'private-limited-company',
                'name' => 'Memorandum & Articles of Association',
                'description' => 'Drafting of the MEMART for a private limited company.',
                'price' => 20000,
            ],
            [
                'type_slug' => 'private-limited-company',
                'name' => 'Private Ltd Incorporation Filing',
                'description' => 'End-to-end filing of incorporation documents for a private limited company.',
                'price' => 60000,
            ],
            [
                'type_slug' => 'private-limited-company',
                'name' => 'Share Certificate Preparation',
                'description' => 'Preparation of share certificates for company allottees.',
                'price' => 15000,
            ],

            // --- plc ---
            [
                'type_slug' => 'public-limited-company',
                'name' => 'PLC Incorporation Filing',
                'description' => 'Registration filing for a public limited company.',
                'price' => 150000,
            ],

            // --- llp ---
            [
                'type_slug' => 'limited-liability-partnership',
                'name' => 'LLP Partnership Agreement Drafting',
                'description' => 'Drafting of the limited liability partnership agreement.',
                'price' => 30000,
            ],
            [
                'type_slug' => 'limited-liability-partnership',
                'name' => 'LLP Registration Filing',
                'description' => 'Filing of LLP registration documents with CAC.',
                'price' => 55000,
            ],

            // --- ngo_trustee ---
            [
                'type_slug' => 'incorporated-trustees-ngo',
                'name' => 'NGO Constitution Drafting',
                'description' => 'Drafting of the governing constitution for an incorporated trustee.',
                'price' => 35000,
            ],
            [
                'type_slug' => 'incorporated-trustees-ngo',
                'name' => 'Incorporated Trustees Registration Filing',
                'description' => 'Filing of NGO/trustee incorporation with CAC.',
                'price' => 80000,
            ],
            [
                'type_slug' => 'incorporated-trustees-ngo',
                'name' => 'SCUML Registration',
                'description' => 'Special Control Unit Against Money Laundering registration for NGOs.',
                'price' => 20000,
            ],

            // --- trademark ---
            [
                'type_slug' => 'trademark',
                'name' => 'Trademark Search',
                'description' => 'Search of the trademark registry for conflicting marks.',
                'price' => 15000,
            ],
            [
                'type_slug' => 'trademark',
                'name' => 'Trademark Registration Filing',
                'description' => 'Filing of trademark application with the Trademarks Registry.',
                'price' => 60000,
            ],

            // --- reservation ---
            [
                'type_slug' => 'name-reservation',
                'name' => 'Name Reservation (60 Days)',
                'description' => 'Reservation of a proposed company/business name for 60 days.',
                'price' => 10000,
            ],

            // --- tin_vat ---
            [
                'type_slug' => 'tin-vat',
                'name' => 'TIN Registration',
                'description' => 'Tax Identification Number registration with FIRS.',
                'price' => 10000,
            ],
            [
                'type_slug' => 'tin-vat',
                'name' => 'VAT Registration',
                'description' => 'Value Added Tax registration with FIRS.',
                'price' => 15000,
            ],

            // --- branding (original 3) ---
            [
                'type_slug' => 'branding',
                'name' => 'Logo Design',
                'description' => 'Custom logo design with source files.',
                'price' => 40000,
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Brand Identity Guide',
                'description' => 'Colour palette, typography, and usage guidelines document.',
                'price' => 35000,
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Business Card Design',
                'description' => 'Print-ready business card design, front and back.',
                'price' => 10000,
            ],

            // --- virtual_address ---
            [
                'type_slug' => 'virtual-address',
                'name' => 'Virtual Address (Lagos)',
                'description' => 'Registered office address in Lagos for correspondence and CAC filings.',
                'price' => 50000,
            ],
            [
                'type_slug' => 'virtual-address',
                'name' => 'Mail Forwarding',
                'description' => 'Monthly forwarding of physical mail received at the virtual address.',
                'price' => 10000,
            ],

            // --- digital_marketing (original 3) ---
            [
                'type_slug' => 'digital-marketing',
                'name' => 'SEO Optimization (Monthly)',
                'description' => 'Ongoing on-page and technical SEO improvements.',
                'price' => 45000,
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Social Media Management (Monthly)',
                'description' => 'Content creation and posting across social channels.',
                'price' => 60000,
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => '1 Year Free Domain',
                'description' => 'One year of domain registration included as an add-on.',
                'price' => 8000,
            ],

            // ═══════════════════════════════════════════════════════════
            // Corporate services catalogue — from service-drop-down.jsx
            // ═══════════════════════════════════════════════════════════

            // --- address ---
            [
                'type_slug' => 'address',
                'name' => 'Virtual Office',
                'description' => null,
                'price' => 45000,
            ],
            [
                'type_slug' => 'address',
                'name' => 'Registered Business Address',
                'description' => null,
                'price' => 35000,
            ],
            [
                'type_slug' => 'address',
                'name' => 'Digital Mailroom Service',
                'description' => null,
                'price' => 15000,
            ],
            [
                'type_slug' => 'address',
                'name' => 'Meeting Room',
                'description' => null,
                'price' => 20000,
            ],
            [
                'type_slug' => 'address',
                'name' => 'Mail Handling',
                'description' => null,
                'price' => 8000,
            ],
            [
                'type_slug' => 'address',
                'name' => 'Coworking Spaces',
                'description' => null,
                'price' => 25000,
            ],

            // --- hr ---
            [
                'type_slug' => 'hr-operations',
                'name' => 'Call Answering Services',
                'description' => null,
                'price' => 30000,
            ],
            [
                'type_slug' => 'hr-operations',
                'name' => 'Virtual Personal Assistant',
                'description' => null,
                'price' => 60000,
            ],
            [
                'type_slug' => 'hr-operations',
                'name' => 'Standardized Employment Contract Template',
                'description' => null,
                'price' => 15000,
            ],
            [
                'type_slug' => 'hr-operations',
                'name' => 'Employee Handbooks',
                'description' => null,
                'price' => 25000,
            ],
            [
                'type_slug' => 'hr-operations',
                'name' => 'Non-Disclosure Agreement Template',
                'description' => null,
                'price' => 10000,
            ],
            [
                'type_slug' => 'hr-operations',
                'name' => 'Staff Code of Conduct Templates',
                'description' => 'Tailored to Nigerian Labour Law.',
                'price' => 12000,
            ],

            // --- accounting ---
            [
                'type_slug' => 'accounting',
                'name' => 'Monthly Bookkeeping',
                'description' => null,
                'price' => 40000,
            ],
            [
                'type_slug' => 'accounting',
                'name' => 'Ledger Maintenance',
                'description' => null,
                'price' => 20000,
            ],
            [
                'type_slug' => 'accounting',
                'name' => 'Payroll & Statutory Deduction',
                'description' => null,
                'price' => 35000,
            ],

            // --- secretarial ---
            [
                'type_slug' => 'corporate-secretarial',
                'name' => 'Corporate Structure Alteration',
                'description' => null,
                'price' => 45000,
            ],
            [
                'type_slug' => 'corporate-secretarial',
                'name' => 'Corporate Seal',
                'description' => null,
                'price' => 12000,
            ],

            // --- tax ---
            [
                'type_slug' => 'tax-advisory-regularization',
                'name' => 'Tax Clearance Certificate Processing',
                'description' => null,
                'price' => 25000,
            ],

            // --- banking ---
            [
                'type_slug' => 'corporate-banking',
                'name' => 'Banking Integration & Onboarding',
                'description' => null,
                'price' => 20000,
            ],
            [
                'type_slug' => 'corporate-banking',
                'name' => 'Consent-Driven Banking Referrals',
                'description' => null,
                'price' => 0,
            ],

            // --- ip ---
            [
                'type_slug' => 'intellectual-property-protection',
                'name' => 'Trademarks & Patents',
                'description' => null,
                'price' => 60000,
            ],

            // --- data ---
            [
                'type_slug' => 'data-protection-governance',
                'name' => 'NDPA Compliance Assistance',
                'description' => null,
                'price' => 50000,
            ],

            // --- export ---
            [
                'type_slug' => 'export-licence',
                'name' => 'NEPC Registration',
                'description' => null,
                'price' => 70000,
            ],
            [
                'type_slug' => 'export-licence',
                'name' => 'Exporter Certificate',
                'description' => null,
                'price' => 45000,
            ],
            [
                'type_slug' => 'export-licence',
                'name' => 'NAFDAC Advisory Support',
                'description' => null,
                'price' => 40000,
            ],

            // --- free-trade ---
            [
                'type_slug' => 'free-trade-enterprise',
                'name' => 'Eligibility Assessment',
                'description' => null,
                'price' => 20000,
            ],
            [
                'type_slug' => 'free-trade-enterprise',
                'name' => 'Documentation Support',
                'description' => null,
                'price' => 30000,
            ],
            [
                'type_slug' => 'free-trade-enterprise',
                'name' => 'Permit Application',
                'description' => null,
                'price' => 80000,
            ],
            [
                'type_slug' => 'free-trade-enterprise',
                'name' => 'Trade License',
                'description' => null,
                'price' => 100000,
            ],

            // --- compliance ---
            [
                'type_slug' => 'compliance-license-regulatory',
                'name' => 'PENCOM License',
                'description' => null,
                'price' => 150000,
            ],
            [
                'type_slug' => 'compliance-license-regulatory',
                'name' => 'NUPRC Permit',
                'description' => null,
                'price' => 200000,
            ],

            // --- branding (from service-drop-down.jsx — distinct from the
            // original 3 branding services above, kept as separate rows
            // since the copy/wording differs) ---
            [
                'type_slug' => 'branding',
                'name' => 'Professional Logo Design',
                'description' => null,
                'price' => 45000,
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Letterhead Templates',
                'description' => null,
                'price' => 8000,
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Business Development Publication',
                'description' => null,
                'price' => 30000,
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Business Card Layout',
                'description' => null,
                'price' => 10000,
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Custom Corporate Website Design',
                'description' => null,
                'price' => 150000,
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Domain Name Registration',
                'description' => null,
                'price' => 8000,
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Google Workspace / Microsoft 365 Email Setup',
                'description' => 'info@yourcompany.ng',
                'price' => 15000,
            ],

            // --- digital-marketing (from service-drop-down.jsx — distinct
            // from the original 3 digital marketing services above) ---
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Social Media Marketing',
                'description' => null,
                'price' => 50000,
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Paid Advertising',
                'description' => null,
                'price' => 60000,
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Search Engine Marketing',
                'description' => null,
                'price' => 55000,
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Search Engine Optimization',
                'description' => null,
                'price' => 45000,
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Email Marketing',
                'description' => null,
                'price' => 30000,
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Content Marketing',
                'description' => null,
                'price' => 40000,
            ],
        ];

        foreach ($services as $index => $service) {
            Service::updateOrCreate(
                ['slug' => Str::slug($service['name'])],
                [
                    'reference' => 'SVC-' . str_pad((string) ($index + 1), 3, '0', STR_PAD_LEFT),
                    'service_type_id' => $typeIds[$service['type_slug']] ?? null,
                    'name' => $service['name'],
                    'description' => $service['description'],
                    'price' => $service['price'],
                    'is_active' => true,
                    'sort_order' => $index,
                ]
            );
        }
    }
}