<?php

namespace App\Support;

use App\Models\Page;

/**
 * Default, admin-editable copy for the home page (Website pages > Home).
 *
 * One source of truth for three things:
 *  - PageContentSeeder::seedHome() (fresh installs / re-seeding),
 *  - the migration that brings an already-deployed site up to date, and
 *  - the documented list of what each home section contains.
 *
 * ensure() is additive: it creates a section that is missing and adds keys a
 * section doesn't have yet, but never overwrites a value an admin has edited
 * (and never re-creates a section an admin chose to deactivate — it only
 * looks at whether the row exists).
 */
class HomePageContent
{
    public const SLUG = 'home';

    /**
     * Section key => [type label, sort order]. Order here is the order the
     * sections appear in the admin editor.
     */
    public const SECTIONS = [
        'hero' => ['Hero', 0],
        'about_teaser' => ['About teaser', 1],
        'why_us' => ['Why choose us', 2],
        'services_teaser' => ['Services teaser', 3],
        'virtual_address_cta' => ['Virtual address CTA', 4],
        'branding_teaser' => ['Branding teaser', 5],
        'domain_search' => ['Domain search CTA', 6],
        'pricing' => ['Pricing section copy & FAQs', 7],
    ];

    protected static function json(string $file): array
    {
        $path = database_path('seeders/page_content/'.$file);

        return is_file($path) ? (json_decode(file_get_contents($path), true) ?? []) : [];
    }

    /** @return array<string, array> */
    public static function defaults(): array
    {
        return [
            'hero' => [
                'title' => 'Register your business name in Nigeria, the easy way',
                'subtitle' => 'Search CAC records instantly, lock in your name, and let our team handle the registration, from start to certificate.',
                'searchLabel' => 'Check if your business name is available',
                'searchPlaceholder' => 'e.g. Adaeze Foods Limited',
                'searchButtonLabel' => 'Check name',
                'trustPoints' => [
                    'Instant CAC name availability check',
                    'We handle all CAC paperwork for you',
                    'Lifetime free business support, not just on day one',
                ],
                'rating' => '4.9/5',
                'reviewText' => '2,300+ businesses registered across Nigeria',
                'verifiedBadge' => ['title' => 'CAC Verified', 'subtitle' => 'Accredited agent'],
                'activityBadge' => ['title' => 'Registered this week', 'subtitle' => '147 new businesses'],
                // Blank = the bundled fallback photo. Upload one here to replace it.
                'heroImage' => '',
            ],

            'about_teaser' => [
                'overlayTitle' => 'Who We Are',
                'heading' => 'Nigerian-built, Nigerian-operated — since 2015.',
                'body' => "DAS Formation was founded by lawyers and compliance professionals who saw capable Nigerian entrepreneurs losing momentum to avoidable bureaucratic friction. Nine years later, we've helped over 5,200 businesses get legally registered get, properly addressed, and commercially ready — all in one place.",
                'statCard' => ['value' => '5,200+', 'label' => 'businesses formed'],
                // 'icon' matches a key in about-teaser.jsx's PILL_ICON_MAP (Award, MapPin, Users).
                'pills' => self::json('home_about_teaser_pills.json'),
                'cta' => ['label' => 'Meet the team', 'href' => '/team'],
            ],

            'why_us' => [
                'label' => 'Why DAS Formation',
                'headingLead' => 'The institutional backbone behind',
                'headingHighlight' => "Nigeria's fastest-growing enterprises",
                'tagline' => "Nigeria's corporate compliance infrastructure",
                'descriptionParas' => [
                    'Formation was established with a singular mandate: to eliminate the institutional friction that has historically prevented Nigerian entrepreneurs from converting ambition into legally constituted enterprises. We operate as a fully accredited Corporate Affairs Commission filing agent, embedding compliance expertise, proprietary technology, and dedicated relationship management into a single, cohesive platform.',
                ],
                // Animated counters under the intro. Value is a number; suffix is "+", "%" or blank.
                'stats' => [
                    ['value' => 5200, 'suffix' => '+', 'label' => 'Companies incorporated'],
                    ['value' => 1500, 'suffix' => '+', 'label' => 'Businesses incorporated'],
                    ['value' => 98, 'suffix' => '%', 'label' => 'Client satisfaction rate'],
                    ['value' => 9, 'suffix' => '', 'label' => 'Years of CAC expertise'],
                ],
                'pillarsHighlight' => 'Six pillars',
                'pillarsText' => 'that distinguish Formation from conventional registration intermediaries.',
                // 'icon' matches a key in why-us-feature.jsx's REASON_ICON_MAP
                // (ShieldCheck, Zap, HeadphonesIcon, FileCheck2, Globe2, Lock).
                'reasons' => self::json('home_why_reasons.json'),
                'reasonLinkLabel' => 'Learn more',
                'reasonLinkHref' => '/business-registration',
                'trustLabel' => 'Regulatory accreditations & institutional affiliations',
                'trustPartners' => self::json('home_why_trust_partners.json'),
            ],

            'services_teaser' => [
                'overlayTitle' => 'What we do',
                'heading' => 'Everything your business needs — in one place.',
                'seeAllLabel' => 'See all services',
                // 'icon' matches a key in service-section.jsx's SERVICE_ICON_MAP.
                'services' => self::json('home_services_teaser.json'),
            ],

            'virtual_address_cta' => [
                'eyebrow' => 'Virtual address service',
                'heading' => 'A prestigious Nigerian address — without the office cost',
                'description' => 'Keep your home address off public CAC records. Get a prime business address in Lagos, Abuja, or Port Harcourt, with every letter scanned and in your inbox the same day.',
                'primaryCtaLabel' => 'Get my {city} address',
                'secondaryCtaLabel' => 'See all packages',
                'mailReceivedLabel' => 'New mail received',
                'mailStatusText' => 'Scanned · Forwarded to your email',
                'mailTimeText' => 'Just now',
                'locations' => self::json('home_address_locations.json'),
                'mailItems' => self::json('home_address_mail_items.json'),
                'perks' => self::json('home_address_perks.json'),
                'stats' => self::json('home_address_stats.json'),
            ],

            'branding_teaser' => [
                'overlayTitle' => 'Brand & Identity',
                'heading' => 'Your company is registered. Now make it unforgettable.',
                'subtitle' => "A legally constituted enterprise demands a brand presence worthy of its ambitions. Formation's creative studio delivers end-to-end identity systems — from the first mark on paper to a live digital presence.",
                // Three cards, in order: logo, website, brochure.
                'cards' => [
                    [
                        'badge' => 'Logo Design',
                        'title' => 'Bespoke Logo & Visual Identity',
                        'body' => 'Every enduring enterprise begins with a mark that communicates authority, trust, and sector relevance at a glance. Our creative directors craft identity systems rooted in your business narrative — not generic templates.',
                        'previewLabel' => 'Logo concept preview',
                        'priceLabel' => 'Starting from',
                        'price' => '₦85,000',
                        'ctaLabel' => 'Get started',
                    ],
                    [
                        'badge' => 'Website Design',
                        'title' => 'Professional Business Website',
                        'body' => 'In an economy where digital credibility precedes every business conversation, your website is your most persuasive commercial instrument. We design and develop conversion-oriented sites that reflect the full weight of your professional standing.',
                        'browserUrl' => 'www.yourcompany.com.ng',
                        'priceLabel' => 'Starting from',
                        'price' => '₦180,000',
                        'ctaLabel' => 'Learn more',
                    ],
                    [
                        'badge' => 'Business Brochure',
                        'title' => 'Business Development Brochure',
                        'body' => 'When entering boardrooms, tendering for contracts, or approaching institutional partners, your collateral speaks before you do. Our business development brochures are designed to command attention, convey competence, and convert prospects into retained clients.',
                        'priceLabel' => 'Starting from',
                        'price' => '₦55,000',
                        'ctaLabel' => 'Learn more',
                    ],
                ],
                'bundle' => [
                    'title' => 'Complete Brand Launch Bundle',
                    'body' => 'Logo + Website + Brochure — everything your newly registered company needs to operate with full commercial credibility from day one.',
                    'chips' => ['3 services, 1 team', '10-day delivery', 'Save up to 30%'],
                    'wasPrice' => '₦320,000',
                    'price' => '₦225,000',
                    'ctaLabel' => 'Get the full bundle',
                ],
                'logoFeatures' => self::json('home_brand_logo_features.json'),
                'websiteFeatures' => self::json('home_brand_website_features.json'),
                'brochureFeatures' => self::json('home_brand_brochure_features.json'),
            ],

            'domain_search' => [
                'eyebrow' => 'Domain Availability',
                'heading' => 'Find the perfect domain for your brand',
                'description' => 'Check availability instantly, then take it straight into a domain, hosting, and website bundle — no need to search twice.',
                'browserLabel' => 'Check availability',
                'availableSuffix' => 'is available.',
                'continueNote' => 'Continues straight into the Domain & Hosting bundle — pick your hosting plan and site details next.',
                'unavailableSuffix' => 'is already taken — try another extension or name.',
                'emptyStateNote' => 'Free to check — register it as part of your website package once you find one you like.',
                'bundleBlurb' => 'Domain registration, standard hosting, and website development — one bundle.',
                'hostingPlansLabel' => 'Hosting plans',
                'hostingDisclaimer' => 'Priced separately from the bundle above — its hosting is included in the flat package price.',
                'linkLabel' => 'See all hosting & website services',
                'linkHref' => '/services',
            ],

            // Copy around the live package cards (the cards, prices and
            // comparison table stay driven by Packages / Services).
            'pricing' => [
                'label' => 'Pricing & Plans',
                'headingLead' => 'Simple, all-inclusive plans.',
                'headingEmphasis' => 'No hidden charges.',
                'subheading' => 'All statutory fees, professional service charges, and document delivery costs are included. What you see is exactly what you pay.',
                'faqLabel' => 'Frequently asked questions',
                'faqs' => [
                    ['q' => 'Can I upgrade my package after registering?', 'a' => 'Yes — you can upgrade at any time. Your existing registration remains valid, and our team handles the additional filings required to move to a higher package. The upgrade fee is just the difference between packages.'],
                    ['q' => 'Are the prices listed one-time fees or recurring?', 'a' => "It depends on the package's billing cycle, shown on each card — most formation packages are one-time, while address and digital marketing packages are typically billed monthly or annually."],
                    ['q' => 'Is there a setup fee or hidden charges?', 'a' => 'None. The prices listed are all-inclusive of statutory fees, our professional service fee, and document courier costs. You will never receive an unexpected invoice from Formation.'],
                    ['q' => 'Does Formation handle rejections or additional queries?', 'a' => 'All packages include resubmission handling at no additional charge. Our agents monitor every filing status in real time and respond to queries within 24 hours.'],
                ],
                'ctaEyebrow' => 'Not sure which plan is right for you?',
                'ctaHeading' => 'Speak with a Formation advisor — free, no obligation.',
                'ctaBody' => 'Our corporate services team will assess your business structure, sector, and growth stage and recommend the most cost-effective path to full legal and commercial readiness.',
                'ctaPrimaryLabel' => 'Book a free 15-min call',
                'ctaSecondaryLabel' => 'See full documentation',
                'ctaSecondaryHref' => '/faqs',
            ],
        ];
    }

    /**
     * Create whatever is missing, never overwrite. Safe to run repeatedly.
     *
     * @return array<string, string> section key => 'created' | 'updated' | 'unchanged'
     */
    public static function ensure(): array
    {
        $page = Page::withTrashed()->where('slug', self::SLUG)->first();

        // An admin deleted the home page on purpose: don't resurrect it.
        if ($page?->trashed()) {
            return [];
        }

        $page ??= Page::create([
            'slug' => self::SLUG,
            'title' => 'Home',
            'template' => 'welcome',
            'meta_title' => 'DAS Formation — Register, Run, and Grow Your Nigerian Business',
            'meta_description' => 'A technology-enabled business services platform for company registration, compliance, virtual address, branding, and digital marketing in Nigeria.',
            'is_published' => true,
        ]);

        $report = [];

        foreach (self::defaults() as $key => $defaults) {
            [$type, $order] = self::SECTIONS[$key];
            $section = $page->sections()->where('key', $key)->first();

            if (! $section) {
                $page->sections()->create([
                    'key' => $key,
                    'type' => $type,
                    'content' => $defaults,
                    'sort_order' => $order,
                    'is_active' => true,
                ]);
                $report[$key] = 'created';

                continue;
            }

            $current = is_array($section->content) ? $section->content : [];
            $missing = array_diff_key($defaults, $current);

            if ($missing === []) {
                $report[$key] = 'unchanged';

                continue;
            }

            $section->update(['content' => $current + $missing]);
            $report[$key] = 'updated';
        }

        return $report;
    }
}
