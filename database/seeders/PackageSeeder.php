<?php

namespace Database\Seeders;

use App\Models\Package;
use App\Models\Service;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;
use RuntimeException;

class PackageSeeder extends Seeder
{
    /**
     * Only 3 packages, each a bundle of several services priced below
     * their combined standalone total (the "savings" shown on the
     * packages page via Package::computed_services_total vs. price).
     *
     * Quote-priced services bundled below carry an explicit price_override
     * (see PKG-003/004/005/007) — Package::computed_services_
     * total requires every attached service to resolve to a real price
     * (its own `price`, or a pivot `price_override` set here). If a
     * future package needs one of those services, give it an explicit
     * 'price_override' entry in that package's `services` list (see
     * below) rather than leaving it to fall back to the service's null
     * price — this seeder checks for that and fails fast if it's missed.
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
                // Sample page_extras — feeds package-detail.tsx's
                // benefits grid / FAQ accordion for this package (the
                // one the "Formation packages" nav's "Compare plans"
                // group links to first, via header-3.jsx's
                // withLivePricing). Other packages are left without
                // page_extras; their detail pages simply skip those two
                // sections, same fallback services without one already
                // use.
                'page_extras' => [
                    'benefits' => [
                        ['title' => 'Fully compliant filing', 'body' => 'Every document is prepared and filed by a qualified professional, checked against current CAC requirements before submission.'],
                        ['title' => 'One flat price', 'body' => 'No hidden charges — statutory fees, filing, and delivery are all included in the price shown.'],
                        ['title' => 'Lifetime business support', 'body' => 'Free ongoing support for this business even after registration is complete, not just during onboarding.'],
                    ],
                    'faqs' => [
                        ['q' => 'How long does incorporation take?', 'a' => 'Most Private Limited Company incorporations complete within 5–7 working days of us receiving all required documents.'],
                        ['q' => 'What if my chosen name is rejected?', 'a' => 'We rerun the CAC name search at no extra charge and file with your next preferred name.'],
                    ],
                ],
                'features' => [
                    'CAC name search & reservation',
                    'Private Ltd incorporation filing',
                    'TIN registration',
                ],
                'services' => [
                    'cac-name-search-reservation',
                    'private-ltd-incorporation-filing',
                    'tin-registration',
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
                    'TIN registration',
                    'Logo design & brand identity guide',
                    'Virtual address (Lagos)',
                    '1 month of SEO optimization',
                ],
                'services' => [
                    'private-ltd-incorporation-filing',
                    'tin-registration',
                    'logo-design',
                    'brand-identity-guide',
                    // "Virtual Address (Lagos)" is no longer in the catalogue
                    // (DASFORMATION_Service_Catalogue-new.docx); "Virtual
                    // Office Address" is now quote-priced, so it is pinned
                    // at the old ₦50,000 for the computed/savings total
                    // only -- same caveat as the overrides in PKG-007.
                    ['slug' => 'virtual-office-address', 'price_override' => 50000],
                    'seo-optimization-monthly',
                ],
            ],
            [
                'reference' => 'PKG-004',
                'service_type' => 'branding',
                'name' => 'Brand Identity Kit',
                'tagline' => 'Look the part from day one.',
                'description' => 'A logo, brand guide, and business card design for businesses ready to look the part on and off paper.',
                'photo_url' => null,
                // Was ₦75,000 including a domain registration pinned at
                // ₦7,000 (see PKG-007's price_override note further
                // below, which carries that same figure forward) —
                // dropped to ₦68,000 now that this package is
                // logo/brand-only. A client who also wants a domain now
                // buys PKG-007 ("Domain & Hosting") alongside this one
                // instead of getting it bundled in here.
                'price' => 68000,
                'billing_cycle' => 'one_time',
                'turnaround_estimate' => '3–5 working days',
                'is_featured' => false,
                'features' => [
                    'Custom logo design',
                    'Brand identity guide',
                    'Business card design',
                ],
                // Domain Name Registration removed from this bundle — it
                // and the ServiceType it belongs to ('branding') were
                // pulled apart specifically so a pure logo/brand-identity
                // order like this one no longer defaults to needing a
                // domain-availability check (Package::
                // DOMAIN_SEARCH_SERVICE_TYPES) or gets asked domain/
                // hosting questions alongside its actual logo_type/
                // color_scheme/brand_personality ones (Package::
                // getIntakeQuestionsAttribute(), sourced from this
                // package's 'branding' ServiceType — see ServiceSeeder's
                // domain-hosting block and ServiceTypeIntakeSchemaSeeder).
                // See PKG-007 below for where domain registration lives
                // now.
                'services' => [
                    'logo-design',
                    'brand-identity-guide',
                    // Quote-priced in the catalogue now; pinned at its old
                    // ₦10,000 so this package's computed total still works.
                    ['slug' => 'business-card-design', 'price_override' => 10000],
                ],
            ],
            [
                'reference' => 'PKG-007',
                'service_type' => 'domain_registration',
                'name' => 'Domain & Hosting',
                'tagline' => 'Get online — domain, hosting, and a website that works.',
                'description' => 'A registered domain, standard hosting, and a developed website for businesses that need their online presence sorted in one bundle.',
                'photo_url' => null,
                'price' => 130000,
                'billing_cycle' => 'one_time',
                'turnaround_estimate' => '5–10 working days',
                'is_featured' => false,
                'features' => [
                    'Domain name registration (1 year)',
                    'Standard web hosting (1 year)',
                    'Website development',
                ],
                'services' => [
                    // No fixed catalog price (varies by extension — see
                    // ServiceSeeder) — pinned to a .com.ng registration
                    // here, the same reference price PKG-004 used to use
                    // for its own domain line item (and what
                    // DomainTldPriceSeeder lists for com.ng). Same "feeds
                    // the 'you save ₦X' total, not charged separately"
                    // caveat as that removed override had.
                    ['slug' => 'domain-name-registration', 'price_override' => 7000],
                    'standard-web-hosting',
                    // 'website-development' is also priced null in
                    // ServiceSeeder ("custom build, scoped per project"
                    // — it kept that pricing note when renamed from
                    // 'Custom Corporate Website Design') — this
                    // package's guard below requires a price_override
                    // for it, same reasoning as domain-name-registration
                    // just above. ₦63,000 makes the three line items add
                    // up to this package's ₦130,000 flat price
                    // (7,000 + 60,000 + 63,000), same "pins it for the
                    // computed/savings total, doesn't change what's
                    // actually billed" caveat.
                    ['slug' => 'website-development', 'price_override' => 63000],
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
                    // Catalogue now has "Virtual Office Address" (quote) in
                    // place of "Virtual Address (Lagos)", and Mail Forwarding
                    // is quote-priced; both pinned at their old prices
                    // (₦50,000 + ₦10,000) for the computed total only.
                    ['slug' => 'virtual-office-address', 'price_override' => 50000],
                    ['slug' => 'mail-forwarding', 'price_override' => 10000],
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
            // Each entry in 'services' is either a plain slug string (no
            // override — use the service's own `price`), or
            // ['slug' => ..., 'price_override' => number] for a service
            // that needs one. A null-priced ("quote after assessment")
            // service *requires* the array form with a price_override, or
            // the guard below stops the seed — see the class docblock.
            $serviceEntries = collect($data['services'])->mapWithKeys(
                fn ($entry, $position) => is_array($entry)
                    ? [$entry['slug'] => ['position' => $position, 'price_override' => $entry['price_override']]]
                    : [$entry => ['position' => $position, 'price_override' => null]]
            );
            unset($data['services']);

            $package = Package::updateOrCreate(
                // Keyed on 'reference', not 'slug': 'reference' (PKG-004,
                // etc.) is this list's stable identifier — a package's
                // `name` (and therefore its derived `slug`) can change,
                // as PKG-004 just did, without meaning "this is a new
                // package". Keying on slug would `create()` a second row
                // whenever a name changes, colliding on the unique
                // `reference` column against the still-present old row
                // instead of updating it.
                ['reference' => $data['reference']],
                [
                    ...$data,
                    'slug' => Str::slug($data['name']),
                    'is_active' => true,
                    'sort_order' => $index,
                ]
            );

            $services = Service::whereIn('slug', $serviceEntries->keys())->get();

            // Guard against Package::getComputedServicesTotalAttribute()'s
            // runtime exception: a service with no fixed price (price ===
            // null, seeded that way for anything "quote after assessment"
            // — see ServiceSeeder) can't be bundled here without a
            // 'price_override', or the package's computed total silently
            // can't be trusted. Catching it at seed time, with the
            // package/service names, is easier to act on than the generic
            // runtime error a page render would surface later.
            foreach ($services as $service) {
                if ($service->price === null && $serviceEntries[$service->slug]['price_override'] === null) {
                    throw new RuntimeException(
                        "Package [{$data['name']}] bundles service [{$service->name}], which has no fixed ".
                        "price. Give it a 'price_override' in this package's services list before seeding."
                    );
                }
            }

            $syncData = $services->mapWithKeys(fn (Service $service) => [
                $service->id => [
                    'price_override' => $serviceEntries[$service->slug]['price_override'],
                    'quantity' => 1,
                    'sort_order' => $serviceEntries[$service->slug]['position'],
                ],
            ]);

            $package->services()->sync($syncData);
        }
    }
}