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
     *
     * A subset of those are seeded with `price => null` instead of an
     * estimate, because a flat catalogue rate doesn't make sense for them
     * at all (regulator-set license/permit fees, "advisory"/"assessment"/
     * "custom" work scoped per client, or ad spend-driven marketing) — see
     * Service::hasFixedPrice(). Each is commented inline with why. This
     * mirrors what 2026_08_26_090000_make_price_nullable_on_services_table
     * added the column for, and the client order flow (New.tsx) already
     * renders "Quote after assessment" for any service priced null.
     * 'Consent-Driven Banking Referrals' is a deliberate exception: its
     * price is 0, not null — it's a real (free) fixed price, not a
     * quote-pending one, so it's left as-is.
     *
     * IMPORTANT: a null-priced service must never be attached to a
     * Package without a pivot `price_override` — see the guard in
     * Package::getComputedServicesTotalAttribute() and PackageSeeder.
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
                // No fixed price: scope (shareholders, share capital,
                // memorandum changes) varies too much per client to quote
                // up front — see the divider comment above.
                'price' => null,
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
                // No fixed price: cost depends on how many years/returns
                // need regularizing before a certificate can be issued.
                'price' => null,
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
                // No fixed price: fee scales with number of classes/marks
                // and whether patent work is involved — assessed per case.
                'price' => null,
            ],

            // --- data ---
            [
                'type_slug' => 'data-protection-governance',
                'name' => 'NDPA Compliance Assistance',
                'description' => null,
                // No fixed price: scope depends on a data-audit of the
                // client's systems before compliance work can be quoted.
                'price' => null,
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
                // No fixed price: advisory scope depends on the product
                // category and how far along the client already is.
                'price' => null,
            ],

            // --- free-trade ---
            // None of the four below carry a fixed price: which free
            // trade zone, sector, and capital requirement apply changes
            // both the regulator's fee and the advisory work involved,
            // so each is quoted after the client's specifics are known.
            [
                'type_slug' => 'free-trade-enterprise',
                'name' => 'Eligibility Assessment',
                'description' => null,
                'price' => null,
            ],
            [
                'type_slug' => 'free-trade-enterprise',
                'name' => 'Documentation Support',
                'description' => null,
                'price' => null,
            ],
            [
                'type_slug' => 'free-trade-enterprise',
                'name' => 'Permit Application',
                'description' => null,
                'price' => null,
            ],
            [
                'type_slug' => 'free-trade-enterprise',
                'name' => 'Trade License',
                'description' => null,
                'price' => null,
            ],

            // --- compliance ---
            // Both regulator fees scale with the client's operating
            // scope (fund size for PENCOM, licence category for NUPRC)
            // and are set by the regulator, not a flat catalogue rate.
            [
                'type_slug' => 'compliance-license-regulatory',
                'name' => 'PENCOM License',
                'description' => null,
                'price' => null,
            ],
            [
                'type_slug' => 'compliance-license-regulatory',
                'name' => 'NUPRC Permit',
                'description' => null,
                'price' => null,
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

            // --- domain-hosting (split OUT of branding — see
            // ServiceIntakeSchemaOverridesSeeder's docblock. These four
            // rows used to sit under 'branding', which meant every
            // branding package/service defaulted to needing a domain-
            // availability check (ServiceType::DOMAIN_SEARCH_TYPE_SLUGS)
            // even for pure logo/brand-identity work, AND every branding
            // package's intake_questions (Package::getIntakeQuestionsAttribute())
            // pulled logo/color/brand-personality questions onto what was
            // really a domain/hosting/web-dev order. Splitting them into
            // their own type resolves both: 'domain-hosting' now carries
            // the domain-search default instead of 'branding' (see
            // ServiceType::DOMAIN_SEARCH_TYPE_SLUGS), and its own
            // intake_schema (ServiceTypeIntakeSchemaSeeder) asks
            // hosting/domain/site questions instead of logo ones. Two of
            // these are RENAMES of existing rows rather than new
            // services, so their historical price/description context
            // carries over under the new name: ---
            [
                'type_slug' => 'domain-hosting',
                'name' => 'Domain Name Registration',
                'description' => null,
                // No fixed price: cost depends on which extension the
                // client registers (.com.ng, .com, .ng, etc. all price
                // differently) — not knowable until that's chosen, so
                // this can't carry one flat catalog figure. See
                // PackageSeeder's PKG-007 entry for how a package that
                // bundles this pins it to one extension's price via a
                // pivot price_override instead.
                'price' => null,
            ],
            [
                'type_slug' => 'domain-hosting',
                // RENAMED from 'Custom Corporate Website Design' — same
                // row/slug lineage, just moved out of 'branding' and
                // renamed to fit its new type. Still a no-fixed-price
                // custom build, scoped per project.
                'name' => 'Website Development',
                'description' => null,
                'price' => null,
            ],
            [
                'type_slug' => 'domain-hosting',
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
                // No fixed price: management fee depends on the client's
                // ad spend/budget, which isn't known up front.
                'price' => null,
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Search Engine Marketing',
                'description' => null,
                // No fixed price: same as Paid Advertising above — SEM is
                // paid-search, so it's ad-spend-driven, not flat-rate.
                'price' => null,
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

            // --- gap-fill: unification cutover, 2026-07-31 ---
            // Legacy branding_orders.package and digital_marketing_orders.package
            // enum values with no equivalent Service row (see the service-order
            // unification design doc's gap-check). Once BrandingOrder/
            // DigitalMarketingOrder are retired, these are the rows their
            // package = 'full_brand_kit' / 'social_media_kit' / 'full_package'
            // orders map onto. website_setup stays a new Digital Marketing row
            // per instruction — 'Custom Corporate Website Design' under
            // Branding is left as-is, not moved.
            [
                'type_slug' => 'branding',
                'name' => 'Full Brand Kit',
                'description' => 'Logo, brand identity guide, business card, and letterhead as one bundled package.',
                'price' => 85000,
            ],
            [
                'type_slug' => 'branding',
                'name' => 'Social Media Kit',
                'description' => 'Branded templates and visual assets for social profiles and posts.',
                'price' => 25000,
            ],
            [
                'type_slug' => 'domain-hosting',
                // RENAMED + MOVED from 'digital-marketing' — see the
                // domain-hosting block above for why. This one keeps its
                // original price/description (a fixed-rate template
                // deploy), just recast as a hosting offering rather than
                // a marketing one, and paired with a hosting-plan/
                // domain-status/mailbox-count intake schema instead of
                // the generic site-goal one it had under digital-
                // marketing (see ServiceIntakeSchemaOverridesSeeder).
                'name' => 'Standard Web Hosting',
                'description' => 'Basic business website setup and launch, distinct from full custom corporate web design.',
                'price' => 60000,
            ],
            [
                'type_slug' => 'digital-marketing',
                'name' => 'Full Digital Marketing Package',
                'description' => 'SEO, paid ads, and social media management bundled as one monthly package.',
                'price' => 120000,
            ],
        ];

        // lucide-react icon name per ServiceType slug — resolveIcon() on
        // the frontend (Browse.tsx / New.tsx) falls back to a generic
        // package icon for any name that doesn't match a real export, so
        // an imprecise choice here degrades gracefully rather than
        // breaking anything. Not all of these are double-checked against
        // the installed lucide-react version — worth a quick visual
        // check after seeding.
        $typeIcons = [
            'business-name' => 'Store',
            'private-limited-company' => 'Building2',
            'public-limited-company' => 'Landmark',
            'limited-liability-partnership' => 'Handshake',
            'incorporated-trustees-ngo' => 'HeartHandshake',
            'trademark' => 'Copyright',
            'name-reservation' => 'BookmarkCheck',
            'tin-vat' => 'Receipt',
            'branding' => 'Palette',
            'virtual-address' => 'MapPin',
            'digital-marketing' => 'Megaphone',
            'address' => 'Building',
            'hr-operations' => 'Users',
            'accounting' => 'Calculator',
            'corporate-secretarial' => 'FileStack',
            'tax-advisory-regularization' => 'FileBarChart',
            'corporate-banking' => 'Banknote',
            'intellectual-property-protection' => 'ShieldCheck',
            'data-protection-governance' => 'Lock',
            'export-licence' => 'Ship',
            'free-trade-enterprise' => 'Globe',
            'compliance-license-regulatory' => 'ClipboardCheck',
        ];

        foreach ($services as $index => $service) {
            Service::updateOrCreate(
                ['slug' => Str::slug($service['name'])],
                [
                    'reference' => 'SVC-' . str_pad((string) ($index + 1), 3, '0', STR_PAD_LEFT),
                    'service_type_id' => $typeIds[$service['type_slug']] ?? null,
                    'name' => $service['name'],
                    'icon' => $service['icon'] ?? ($typeIcons[$service['type_slug']] ?? null),
                    'description' => $service['description'],
                    'price' => $service['price'],
                    'is_active' => true,
                    'sort_order' => $index,
                ]
            );
        }
    }
}