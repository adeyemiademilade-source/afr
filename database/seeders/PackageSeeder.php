<?php

namespace Database\Seeders;

use App\Models\Package;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class PackageSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $packages = [
            // Registration
            ['service_type' => 'business_name',     'name' => 'Business Name Registration',            'price' => 15000,  'cycle' => 'one_time'],
            ['service_type' => 'private_ltd',        'name' => 'Private Limited Company Registration',  'price' => 65000,  'cycle' => 'one_time'],
            ['service_type' => 'plc',                'name' => 'Public Limited Company Registration',   'price' => 350000, 'cycle' => 'one_time'],
            ['service_type' => 'llp',                'name' => 'Limited Liability Partnership Registration', 'price' => 85000, 'cycle' => 'one_time'],
            ['service_type' => 'ngo_trustee',        'name' => 'NGO / Incorporated Trustees Registration', 'price' => 90000, 'cycle' => 'one_time'],
            ['service_type' => 'trademark',          'name' => 'Trademark Registration',                'price' => 55000,  'cycle' => 'one_time'],
            ['service_type' => 'reservation',        'name' => 'Business Name Reservation',             'price' => 10000,  'cycle' => 'one_time'],
            ['service_type' => 'tin_vat',            'name' => 'TIN & VAT Registration',                'price' => 25000,  'cycle' => 'one_time'],

            // Branding (replaces the old branding_orders.package enum)
            ['service_type' => 'branding', 'name' => 'Logo Design',        'price' => 25000, 'cycle' => 'one_time'],
            ['service_type' => 'branding', 'name' => 'Business Card Design', 'price' => 15000, 'cycle' => 'one_time'],
            ['service_type' => 'branding', 'name' => 'Letterhead Design',  'price' => 12000, 'cycle' => 'one_time'],
            ['service_type' => 'branding', 'name' => 'Full Brand Kit',     'price' => 45000, 'cycle' => 'one_time'],
            ['service_type' => 'branding', 'name' => 'Social Media Kit',   'price' => 20000, 'cycle' => 'one_time'],

            // Virtual address (replaces the old virtual_address_orders.plan enum)
            ['service_type' => 'virtual_address', 'name' => 'Virtual Address — Monthly',   'price' => 15000, 'cycle' => 'monthly'],
            ['service_type' => 'virtual_address', 'name' => 'Virtual Address — Quarterly', 'price' => 40000, 'cycle' => 'quarterly'],
            ['service_type' => 'virtual_address', 'name' => 'Virtual Address — Annual',    'price' => 60000, 'cycle' => 'annual'],

            // Digital marketing (replaces the old digital_marketing_orders.package + billing_cycle enums)
            ['service_type' => 'digital_marketing', 'name' => 'Social Media Management',       'price' => 75000,  'cycle' => 'monthly'],
            ['service_type' => 'digital_marketing', 'name' => 'SEO Package',                   'price' => 90000,  'cycle' => 'monthly'],
            ['service_type' => 'digital_marketing', 'name' => 'Paid Ads Management',            'price' => 100000, 'cycle' => 'monthly'],
            ['service_type' => 'digital_marketing', 'name' => 'Website Setup',                  'price' => 150000, 'cycle' => 'one_time'],
            ['service_type' => 'digital_marketing', 'name' => 'Full Digital Marketing Package', 'price' => 200000, 'cycle' => 'monthly'],
        ];

        foreach ($packages as $i => $data) {
            Package::create([
                'reference' => sprintf('PKG-%03d', $i + 1),
                'service_type' => $data['service_type'],
                'name' => $data['name'],
                'slug' => Str::slug($data['name']),
                'description' => null,
                'price' => $data['price'],
                'billing_cycle' => $data['cycle'],
                'features' => null,
                'is_active' => true,
                'sort_order' => $i,
            ]);
        }
    }
}
