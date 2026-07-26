<?php

namespace Database\Seeders;

use App\Models\Package;
use App\Models\Service;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class PackageSeeder extends Seeder
{
    /**
     * Only 3 packages, each a bundle of several services priced below
     * their combined standalone total (the "savings" shown on the
     * packages page via Package::computed_services_total vs. price).
     */
    public function run(): void
    {
        $packages = [
            [
                'reference' => 'PKG-001',
                'service_type' => 'business_name',
                'name' => 'Starter Business Registration',
                'tagline' => 'Launch legally, fast.',
                'description' => 'Reserve and register your business name, plus get your tax ID — the essentials to start trading legally.',
                'photo_url' => 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80',
                'price' => 37500,
                'billing_cycle' => 'one_time',
                'turnaround_estimate' => '2–5 working days',
                'is_featured' => false,
                'features' => [
                    'CAC name search & reservation',
                    'Business name registration filing',
                    'TIN registration',
                    'Digital certificate delivery',
                ],
                'services' => [
                    'cac-name-search-reservation',
                    'business-name-registration-filing',
                    'tin-registration',
                ],
            ],
            [
                'reference' => 'PKG-002',
                'service_type' => 'private_ltd',
                'name' => 'Standard Private Limited Company',
                'tagline' => 'Incorporate with full credibility.',
                'description' => 'Full incorporation of a private limited company, with tax registrations included.',
                'photo_url' => 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=900&q=80',
                'price' => 90000,
                'billing_cycle' => 'one_time',
                'turnaround_estimate' => '5–7 working days',
                'is_featured' => true,
                'features' => [
                    'CAC name search & reservation',
                    'Memorandum & Articles of Association',
                    'Private Ltd incorporation filing',
                    'TIN registration',
                    'VAT registration',
                ],
                'services' => [
                    'cac-name-search-reservation',
                    'memorandum-articles-of-association',
                    'private-ltd-incorporation-filing',
                    'tin-registration',
                    'vat-registration',
                ],
            ],
            [
                'reference' => 'PKG-003',
                'service_type' => 'private_ltd',
                'name' => 'Premium Complete Business Suite',
                'tagline' => 'Incorporated, branded, and live from day one.',
                'description' => 'Incorporation, tax registration, brand identity, a Lagos virtual address, and a month of SEO — everything to launch and look the part.',
                'photo_url' => 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=80',
                'price' => 215000,
                'billing_cycle' => 'one_time',
                'turnaround_estimate' => '7–14 working days',
                'is_featured' => false,
                'features' => [
                    'Private Ltd incorporation filing',
                    'Memorandum & Articles of Association',
                    'Share certificate preparation',
                    'TIN & VAT registration',
                    'Logo design & brand identity guide',
                    'Virtual address (Lagos)',
                    '1 month of SEO optimization',
                ],
                'services' => [
                    'private-ltd-incorporation-filing',
                    'memorandum-articles-of-association',
                    'share-certificate-preparation',
                    'tin-registration',
                    'vat-registration',
                    'logo-design',
                    'brand-identity-guide',
                    'virtual-address-lagos',
                    'seo-optimization-monthly',
                ],
            ],
            [
                'reference' => 'PKG-004',
                'service_type' => 'branding',
                'name' => 'Brand Identity & Launch Kit',
                'tagline' => 'Look the part from day one.',
                'description' => 'A logo, brand guide, and business card design bundle for businesses ready to look the part.',
                'photo_url' => null,
                'price' => 70000,
                'billing_cycle' => 'one_time',
                'turnaround_estimate' => '3–5 working days',
                'is_featured' => false,
                'features' => [
                    'Custom logo design',
                    'Brand identity guide',
                    'Business card design',
                ],
                'services' => [
                    'logo-design',
                    'brand-identity-guide',
                    'business-card-design',
                ],
            ],
            [
                'reference' => 'PKG-005',
                'service_type' => 'virtual_address',
                'name' => 'Virtual Office Address (Lagos, Annual)',
                'tagline' => 'A registered address, without the rent.',
                'description' => 'A registered Lagos office address for correspondence and CAC filings, with mail forwarding included, billed annually.',
                'photo_url' => null,
                'price' => 54000,
                'billing_cycle' => 'annual',
                'turnaround_estimate' => '1–2 working days',
                'is_featured' => false,
                'features' => [
                    'Registered virtual address (Lagos)',
                    'Mail forwarding',
                    'Renewal reminders',
                ],
                'services' => [
                    'virtual-address-lagos',
                    'mail-forwarding',
                ],
            ],
            [
                'reference' => 'PKG-006',
                'service_type' => 'digital_marketing',
                'name' => 'Digital Growth Package (Monthly)',
                'tagline' => 'Stay visible, every month.',
                'description' => 'Ongoing SEO and social media management to keep your business visible online, billed monthly.',
                'photo_url' => null,
                'price' => 95000,
                'billing_cycle' => 'monthly',
                'turnaround_estimate' => null,
                'is_featured' => false,
                'features' => [
                    'Monthly SEO optimization',
                    'Social media management',
                    'Monthly performance summary',
                ],
                'services' => [
                    'seo-optimization-monthly',
                    'social-media-management-monthly',
                ],
            ],
        ];

        foreach ($packages as $index => $data) {
            $serviceSlugs = $data['services'];
            unset($data['services']);

            $package = Package::updateOrCreate(
                ['slug' => Str::slug($data['name'])],
                [
                    ...$data,
                    'slug' => Str::slug($data['name']),
                    'is_active' => true,
                    'sort_order' => $index,
                ]
            );

            $syncData = Service::whereIn('slug', $serviceSlugs)
                ->get()
                ->mapWithKeys(fn (Service $service) => [
                    $service->id => [
                        'price_override' => null,
                        'quantity' => 1,
                        'sort_order' => array_search($service->slug, $serviceSlugs),
                    ],
                ]);

            $package->services()->sync($syncData);
        }
    }
}