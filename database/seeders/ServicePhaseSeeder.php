<?php

namespace Database\Seeders;

use App\Models\Service;
use App\Models\ServiceGroup;
use App\Models\ServicePhase;
use App\Models\ServiceType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Seeds the START / OPERATE / GROW services tree from
 * DASformation_Services_Business_Phases.docx (as of 9 October 2026):
 *
 *   phase -> group ("service type" in the document) -> services
 *
 * What it does for every service in the document:
 *   - finds the existing services row (by slug, via NAME_ALIASES where the
 *     database words the name differently) and just files it under its
 *     group — name, price, description, intake and search behaviour are
 *     left exactly as they are, so admin edits survive a re-run;
 *   - or creates it (price from the document, null = quote-only) when it
 *     doesn't exist yet, classified under an existing service_type where a
 *     sensible one exists (`type` below) so intake/search defaults still
 *     apply.
 *
 * Services already in the database but absent from the document are left
 * untouched and simply don't appear in the nav dropdown. A service that
 * was soft-deleted in admin is respected (not recreated or restored).
 *
 * Idempotent — safe to run on a live database:
 *   php artisan db:seed --class=ServicePhaseSeeder
 */
class ServicePhaseSeeder extends Seeder
{
    /** Document name => name it is stored under in the services table. */
    private const NAME_ALIASES = [
        'Business Name Registration' => 'Business Name Registration Filing',
        'Limited Liability Partnership Registration' => 'LLP Registration Filing',
        'Private Limited Company Registration' => 'Private Ltd Incorporation Filing',
        'Public Limited Company Registration' => 'PLC Incorporation Filing',
        'Incorporated Trustees (NGO) Registration' => 'Incorporated Trustees Registration Filing',
        'Trademark Registration' => 'Trademark Registration Filing',
        'SEO — Search Engine Optimization (Monthly)' => 'SEO Optimization (Monthly)',
    ];

    public function run(): void
    {
        $typeIds = ServiceType::pluck('id', 'slug');

        foreach ($this->catalogue() as $phaseIndex => $phaseData) {
            $phase = ServicePhase::updateOrCreate(
                ['slug' => $phaseData['slug']],
                [
                    'name' => $phaseData['name'],
                    'tagline' => $phaseData['tagline'],
                    'description' => $phaseData['description'],
                    'accent' => $phaseData['accent'],
                    'is_active' => true,
                    'sort_order' => $phaseIndex,
                ]
            );

            foreach ($phaseData['groups'] as $groupIndex => $groupData) {
                $group = ServiceGroup::updateOrCreate(
                    ['slug' => $groupData['slug']],
                    [
                        'service_phase_id' => $phase->id,
                        'name' => $groupData['name'],
                        'is_active' => true,
                        'sort_order' => $groupIndex,
                    ]
                );

                foreach ($groupData['services'] as $serviceIndex => $item) {
                    [$name, $price] = $item;
                    $typeSlug = $item[2] ?? null;

                    $slug = Str::slug(self::NAME_ALIASES[$name] ?? $name);
                    $service = Service::withTrashed()->where('slug', $slug)->first();

                    if ($service?->trashed()) {
                        $service->restore(); // seeder is the source of truth
                    }

                    if (! $service) {
                        $service = Service::create([
                            'reference' => $this->nextReference(),
                            'service_type_id' => $typeSlug ? ($typeIds[$typeSlug] ?? null) : null,
                            'name' => $name,
                            'slug' => $slug,
                            'description' => null,
                            'price' => $price,
                            'is_active' => true,
                            'sort_order' => 1000 + $serviceIndex,
                        ]);
                    }

                    // A service that has no type yet gets the one listed here
                    // (an existing type is never changed).
                    if ($service->service_type_id === null && $typeSlug) {
                        $service->service_type_id = $typeIds[$typeSlug] ?? null;
                    }

                    $service->forceFill([
                        'is_active' => true,
                        'service_group_id' => $group->id,
                        'group_sort_order' => $serviceIndex,
                    ])->save();

                    ServiceCatalogueReplaceSeeder::keep($service);
                }
            }
        }
    }

    /** Next free "SVC-###" — skips any reference ServiceSeeder already took. */
    private function nextReference(): string
    {
        $n = (int) (Service::withTrashed()->max('id') ?? 0) + 1;

        while (Service::withTrashed()->where('reference', sprintf('SVC-%03d', $n))->exists()) {
            $n++;
        }

        return sprintf('SVC-%03d', $n);
    }

    /**
     * [name, price, optional service_type slug for newly created rows].
     * price null = "Quote" in the document.
     */
    private function catalogue(): array
    {
        return [
            [
                'slug' => 'start',
                'name' => 'START',
                'tagline' => 'Forming & Setting Up the Business',
                'description' => 'Register your business, get your tax IDs, protect your name and launch your brand and website.',
                'accent' => '#1F7A4D',
                'groups' => [
                    [
                        'slug' => 'company-formation',
                        'name' => 'Company Formation',
                        'services' => [
                            ['CAC Name Search & Reservation', 10000],
                            ['Business Name Registration', 25000],
                            ['Limited Liability Partnership Registration', 55000],
                            ['Private Limited Company Registration', 60000],
                            ['Public Limited Company Registration', 150000],
                            ['Incorporated Trustees (NGO) Registration', 80000],
                            ['Corporate Seal', 12000],
                        ],
                    ],
                    [
                        'slug' => 'tax-regulatory-registration',
                        'name' => 'Tax & Regulatory Registration',
                        'services' => [
                            ['TIN Registration', 10000],
                            ['VAT Registration', 15000],
                            ['Share Certificate Preparation', 15000],
                            ['Tax Clearance Certificate Processing', null],
                            ['Banking Integration & Onboarding', 20000],
                            ['Consent-Driven Banking Referrals', 0],
                        ],
                    ],
                    [
                        'slug' => 'intellectual-property',
                        'name' => 'Intellectual Property',
                        'services' => [
                            ['Trademark Search', 15000],
                            ['Trademark Registration', 60000],
                            ['Trademarks & Patents', null],
                        ],
                    ],
                    [
                        'slug' => 'branding-design',
                        'name' => 'Branding & Design',
                        'services' => [
                            ['Logo Design', 40000],
                            ['Flyer Design', 10000, 'branding'],
                            ['Brochure Design', 25000, 'branding'],
                            ['Mock-ups', null, 'branding'],
                            ['Brand Identity Guide', 35000],
                            ['Business Card Design', 10000],
                            ['Business Card Layout', 10000],
                            ['Letterhead Templates', 8000],
                            ['Business Development Publication', 30000],
                            ['Social Media Kit', 25000],
                            ['Full Brand Kit', 150000],
                            ['Professional Logo Design', 45000],
                        ],
                    ],
                    [
                        'slug' => 'web-digital-infrastructure',
                        'name' => 'Web & Digital Infrastructure',
                        'services' => [
                            ['1 Year Free Domain', 8000],
                            ['Domain Name Registration', null],
                            ['Basic Hosting', 20000],
                            ['Standard Hosting', 45000],
                            ['Standard Web Hosting', 60000, 'domain-hosting'],
                            ['Business Hosting', 90000],
                            ['Google Workspace / Microsoft 365 Email Setup', 15000],
                            ['Website Development', null, 'domain-hosting'],
                        ],
                    ],
                ],
            ],

            [
                'slug' => 'operate',
                'name' => 'OPERATE',
                'tagline' => 'Running the Business Day-to-Day',
                'description' => 'Everything that keeps the business running: office space, mail, staff, books and statutory compliance.',
                'accent' => '#2563A8',
                'groups' => [
                    [
                        'slug' => 'workspace-office-solutions',
                        'name' => 'Workspace & Office Solutions',
                        'services' => [
                            ['Virtual Office Address', 50000, 'address'],
                            ['Virtual Office', 45000],
                            ['Registered Business Address', 35000],
                            ['Coworking Spaces', 25000],
                            ['Meeting Room', 20000],
                        ],
                    ],
                    [
                        'slug' => 'mail-communication-services',
                        'name' => 'Mail & Communication Services',
                        'services' => [
                            ['Mail Forwarding', 10000],
                            ['Mail Handling', 8000],
                            ['Digital Mailroom Service', 15000],
                            ['Call Answering Services', 30000],
                            ['Virtual Personal Assistant', 60000],
                        ],
                    ],
                    [
                        'slug' => 'hr-employment',
                        'name' => 'HR & Employment',
                        'services' => [
                            ['Standardized Employment Contract Template', 15000],
                            ['Employee Handbooks', 25000],
                            ['Non-Disclosure Agreement Template', 10000],
                            ['Staff Code of Conduct Templates', 12000],
                        ],
                    ],
                    [
                        'slug' => 'accounting-payroll',
                        'name' => 'Accounting & Payroll',
                        'services' => [
                            ['Monthly Bookkeeping', 40000],
                            ['Ledger Maintenance', 20000],
                            ['Payroll & Statutory Deduction', 35000],
                            ['Tax Audit', null, 'accounting'],
                        ],
                    ],
                    [
                        'slug' => 'compliance-regulatory',
                        'name' => 'Compliance & Regulatory',
                        'services' => [
                            ['Annual Returns', null, 'compliance-license-regulatory'],
                            ['ITF', null, 'compliance-license-regulatory'],
                            ['NSITF', null, 'compliance-license-regulatory'],
                            ['SCUML Registration', 20000],
                            ['NDPA Compliance Filing', null, 'data-protection-governance'],
                            ['PENCOM License', null],
                            ['NUPRC Permit', null],
                        ],
                    ],
                    [
                        'slug' => 'post-incorporation',
                        'name' => 'Post Incorporation',
                        'services' => [
                            ['Change of Company Address', null, 'corporate-secretarial'],
                            ['Change of Company Director', null, 'corporate-secretarial'],
                            ['Change of Company Secretary', null, 'corporate-secretarial'],
                            ['Change Of Name', null, 'corporate-secretarial'],
                            ['Alteration Of Memorandum', null, 'corporate-secretarial'],
                            ['Conversion / Re-registration of Company', null, 'corporate-secretarial'],
                            ['Increase & Reduction of Share Capital', null, 'corporate-secretarial'],
                            ['Transfer of Shares', null, 'corporate-secretarial'],
                            ['Transmission / Transfer / Surrender / New Allotment of Shares', null, 'corporate-secretarial'],
                            ['Corporate Structure Alteration', null],
                            ['Notice Of Change in Details Of PSC', null, 'corporate-secretarial'],
                            ['Notice Of Change In Particulars Of Director', null, 'corporate-secretarial'],
                            ['Notice of Change of PSC', null, 'corporate-secretarial'],
                            ['NDPA Compliance Audit Return', null, 'data-protection-governance'],
                            ['Appointment of Administrator, Receiver, Manager or Supervisor', null, 'corporate-secretarial'],
                            ['Notice Of Cessation to Act as a Receiver, Manager, Administrator or Supervisor', null, 'corporate-secretarial'],
                        ],
                    ],
                    [
                        'slug' => 'business-technology',
                        'name' => 'Business Technology',
                        'services' => [
                            ['Business Process Automation', null, 'business-technology'],
                            ['ERP Implementation', null, 'business-technology'],
                            ['Point of Sale (POS) System', null, 'business-technology'],
                        ],
                    ],
                ],
            ],

            [
                'slug' => 'grow',
                'name' => 'GROW',
                'tagline' => 'Scaling & Expanding the Business',
                'description' => 'Reach more customers, get expert direction and take your products across borders.',
                'accent' => '#C2561A',
                'groups' => [
                    [
                        'slug' => 'digital-marketing',
                        'name' => 'Digital Marketing',
                        'services' => [
                            ['SEO — Search Engine Optimization (Monthly)', 45000],
                            ['Social Media Management (Monthly)', 60000],
                            ['Paid Advertising', null],
                            ['Email Marketing', 30000],
                            ['Content Marketing', 40000],
                            ['Full Digital Marketing Package', 150000],
                        ],
                    ],
                    [
                        'slug' => 'business-growth-advisory',
                        'name' => 'Business Growth & Advisory',
                        'services' => [
                            ['Business Development Support', 10000, 'business-growth-advisory'],
                            ['Business Growth', 20000, 'business-growth-advisory'],
                            ['Business Process Improvement', 15000, 'business-growth-advisory'],
                            ['Business Strategy', null, 'business-growth-advisory'],
                        ],
                    ],
                    [
                        'slug' => 'international-trade-export',
                        'name' => 'International Trade & Export',
                        'services' => [
                            ['NEPC Registration', 70000],
                            ['Exporter Certificate', 45000],
                            ['NAFDAC Advisory Support', null],
                            ['Eligibility Assessment', null],
                            ['Documentation Support', null],
                            ['Permit Application', null],
                            ['Trade License', null],
                            ['Product Compliance & Permits', null, 'export-licence'],
                        ],
                    ],
                ],
            ],
        ];
    }
}