<?php

namespace Database\Seeders;

use App\Models\Service;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class ServiceSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $services = [
            // --- business_name ---
            [
                'service_type' => 'business_name',
                'name' => 'CAC Name Search & Reservation',
                'description' => 'Availability check and reservation of your proposed business name with CAC.',
                'price' => 10000,
            ],
            [
                'service_type' => 'business_name',
                'name' => 'Business Name Registration Filing',
                'description' => 'Preparation and filing of business name registration documents with CAC.',
                'price' => 25000,
            ],

            // --- private_ltd ---
            [
                'service_type' => 'private_ltd',
                'name' => 'Memorandum & Articles of Association',
                'description' => 'Drafting of the MEMART for a private limited company.',
                'price' => 20000,
            ],
            [
                'service_type' => 'private_ltd',
                'name' => 'Private Ltd Incorporation Filing',
                'description' => 'End-to-end filing of incorporation documents for a private limited company.',
                'price' => 60000,
            ],
            [
                'service_type' => 'private_ltd',
                'name' => 'Share Certificate Preparation',
                'description' => 'Preparation of share certificates for company allottees.',
                'price' => 15000,
            ],

            // --- plc ---
            [
                'service_type' => 'plc',
                'name' => 'PLC Incorporation Filing',
                'description' => 'Registration filing for a public limited company.',
                'price' => 150000,
            ],

            // --- llp ---
            [
                'service_type' => 'llp',
                'name' => 'LLP Partnership Agreement Drafting',
                'description' => 'Drafting of the limited liability partnership agreement.',
                'price' => 30000,
            ],
            [
                'service_type' => 'llp',
                'name' => 'LLP Registration Filing',
                'description' => 'Filing of LLP registration documents with CAC.',
                'price' => 55000,
            ],

            // --- ngo_trustee ---
            [
                'service_type' => 'ngo_trustee',
                'name' => 'NGO Constitution Drafting',
                'description' => 'Drafting of the governing constitution for an incorporated trustee.',
                'price' => 35000,
            ],
            [
                'service_type' => 'ngo_trustee',
                'name' => 'Incorporated Trustees Registration Filing',
                'description' => 'Filing of NGO/trustee incorporation with CAC.',
                'price' => 80000,
            ],
            [
                'service_type' => 'ngo_trustee',
                'name' => 'SCUML Registration',
                'description' => 'Special Control Unit Against Money Laundering registration for NGOs.',
                'price' => 20000,
            ],

            // --- trademark ---
            [
                'service_type' => 'trademark',
                'name' => 'Trademark Search',
                'description' => 'Search of the trademark registry for conflicting marks.',
                'price' => 15000,
            ],
            [
                'service_type' => 'trademark',
                'name' => 'Trademark Registration Filing',
                'description' => 'Filing of trademark application with the Trademarks Registry.',
                'price' => 60000,
            ],

            // --- reservation ---
            [
                'service_type' => 'reservation',
                'name' => 'Name Reservation (60 Days)',
                'description' => 'Reservation of a proposed company/business name for 60 days.',
                'price' => 10000,
            ],

            // --- tin_vat ---
            [
                'service_type' => 'tin_vat',
                'name' => 'TIN Registration',
                'description' => 'Tax Identification Number registration with FIRS.',
                'price' => 10000,
            ],
            [
                'service_type' => 'tin_vat',
                'name' => 'VAT Registration',
                'description' => 'Value Added Tax registration with FIRS.',
                'price' => 15000,
            ],

            // --- branding ---
            [
                'service_type' => 'branding',
                'name' => 'Logo Design',
                'description' => 'Custom logo design with source files.',
                'price' => 40000,
            ],
            [
                'service_type' => 'branding',
                'name' => 'Brand Identity Guide',
                'description' => 'Colour palette, typography, and usage guidelines document.',
                'price' => 35000,
            ],
            [
                'service_type' => 'branding',
                'name' => 'Business Card Design',
                'description' => 'Print-ready business card design, front and back.',
                'price' => 10000,
            ],

            // --- virtual_address ---
            [
                'service_type' => 'virtual_address',
                'name' => 'Virtual Address (Lagos)',
                'description' => 'Registered office address in Lagos for correspondence and CAC filings.',
                'price' => 50000,
            ],
            [
                'service_type' => 'virtual_address',
                'name' => 'Mail Forwarding',
                'description' => 'Monthly forwarding of physical mail received at the virtual address.',
                'price' => 10000,
            ],

            // --- digital_marketing ---
            [
                'service_type' => 'digital_marketing',
                'name' => 'SEO Optimization (Monthly)',
                'description' => 'Ongoing on-page and technical SEO improvements.',
                'price' => 45000,
            ],
            [
                'service_type' => 'digital_marketing',
                'name' => 'Social Media Management (Monthly)',
                'description' => 'Content creation and posting across social channels.',
                'price' => 60000,
            ],
            [
                'service_type' => 'digital_marketing',
                'name' => '1 Year Free Domain',
                'description' => 'One year of domain registration included as an add-on.',
                'price' => 8000,
            ],
        ];

        foreach ($services as $index => $service) {
            Service::updateOrCreate(
                ['slug' => Str::slug($service['name'])],
                [
                    'reference' => 'SVC-' . str_pad((string) ($index + 1), 3, '0', STR_PAD_LEFT),
                    'service_type' => $service['service_type'],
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