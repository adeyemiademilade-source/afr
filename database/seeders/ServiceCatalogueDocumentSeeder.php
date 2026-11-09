<?php

namespace Database\Seeders;

use App\Models\Service;
use App\Models\ServiceGroup;
use App\Models\ServicePhase;
use App\Models\ServiceType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Replaces the services catalogue with the one in
 * DASFORMATION_Service_Catalogue-new.docx, which is the source of truth for
 * which services exist, what they are called, what they cost, which
 * START / OPERATE / GROW group they sit in and the order they are listed in.
 *
 *   php artisan db:seed --class=ServiceCatalogueDocumentSeeder
 *
 * (DatabaseSeeder calls this in place of ServiceCatalogueReplaceSeeder.)
 *
 * In one transaction it:
 *   1. makes sure the three phases, the 15 nav groups the document uses and
 *      the "Import Licence" service type exist;
 *   2. creates or updates every service in the document -- name, price,
 *      service type, nav group, position in the group and in the catalogue,
 *      active, restored if it had been soft-deleted;
 *   3. soft-deletes (and deactivates) every other service, like
 *      ServiceCatalogueReplaceSeeder did: service_orders.service_id is
 *      ON DELETE RESTRICT, so rows are never hard-deleted;
 *   4. re-runs the intake seeders (type schemas, per-service overrides,
 *      per-service forms), which are keyed on service slugs.
 *
 * How a document row is matched to an existing service:
 *   - by slug. The slug is Str::slug(name) unless SLUG_PINS pins it: a pinned
 *     service keeps its existing slug while taking the document's name, so
 *     URLs, intake forms and the code that looks services up by slug keep
 *     working (see SLUG_PINS below for which ones and why).
 *   - an existing service keeps its description, detailed_description,
 *     page_extras, intake_schema, search_override, icon and reference. Only a
 *     service the document adds is created from scratch (no description:
 *     the document has none).
 *
 * Reading the document:
 *   - "Quote" is price null; "Free" is 0; "₦8,000 (per hour)" is 8000, and the
 *     unit is stored in page_extras.price_unit (there is no unit column).
 *   - A blank price cell (the three Accounting rows) is stored as null,
 *     i.e. "quote after assessment", rather than keeping an old price.
 *   - The "Nav group" column decides the service's group and therefore its
 *     START / OPERATE / GROW category. The section headings are only used
 *     for ordering: service types drive intake and name/domain search by
 *     slug, so they are left as they are (a service keeps its type).
 *
 * One service is NOT in the document but is kept: see CARRIED_OVER.
 *
 * Idempotent -- safe to run repeatedly.
 */
class ServiceCatalogueDocumentSeeder extends Seeder
{
    /** Nav group (document's "Nav group" column) => [phase slug, group slug]. */
    private const NAV_GROUPS = [
        'Company Formation' => ['start', 'company-formation'],
        'Intellectual Property' => ['start', 'intellectual-property'],
        'Tax & Regulatory Registration' => ['start', 'tax-regulatory-registration'],
        'Branding & Design' => ['start', 'branding-design'],
        'Web & Digital Infrastructure' => ['start', 'web-digital-infrastructure'],
        'Workspace & Office Solutions' => ['operate', 'workspace-office-solutions'],
        'Mail & Communication Services' => ['operate', 'mail-communication-services'],
        'HR & Employment' => ['operate', 'hr-employment'],
        'Accounting & Payroll' => ['operate', 'accounting-payroll'],
        'Post Incorporation' => ['operate', 'post-incorporation'],
        'Compliance & Regulatory' => ['operate', 'compliance-regulatory'],
        'Business Technology' => ['operate', 'business-technology'],
        'Digital Marketing' => ['grow', 'digital-marketing'],
        'International Trade & Export' => ['grow', 'international-trade-export'],
        'Business Growth & Advisory' => ['grow', 'business-growth-advisory'],
    ];

    /** Same values ServicePhaseSeeder uses; only created if missing. */
    private const PHASES = [
        'start' => ['START', 'Forming & Setting Up the Business', 'Register your business, get your tax IDs, protect your name and launch your brand and website.', '#1F7A4D'],
        'operate' => ['OPERATE', 'Running the Business Day-to-Day', 'Everything that keeps the business running: office space, mail, staff, books and statutory compliance.', '#2563A8'],
        'grow' => ['GROW', 'Scaling & Expanding the Business', 'Reach more customers, get expert direction and take your products across borders.', '#C2561A'],
    ];

    /**
     * Document name => the slug the service already has (or must have).
     *
     * Renames, same service:
     *   Private Ltd Company Registration, Public Ltd Company Registration,
     *   Limited Liability Partnership, Incorporated Trustees Registration,
     *   Trademark Registration (were "... Filing"), Bookkeeping (was
     *   "Monthly Bookkeeping"), Free Trade Eligibility Assessment (was
     *   "Eligibility Assessment"), Mailroom Scanning & Forwarding (was
     *   "Digital Mailroom Service" -- a judgement call).
     *
     * Hosting. The document has four yearly tiers; the code recognises four
     * hosting slugs (Admin\HostingServiceController, HostingSubscription,
     * HostingServiceOrderSeeder, ServiceIntakeSchemaOverridesSeeder). They are
     * paired by price, which also keeps what existing orders paid meaningful:
     *   Starter  ₦20,000 <- basic-hosting         (was ₦20,000)
     *   Basic    ₦40,000 <- standard-hosting      (was ₦45,000)
     *   Standard ₦60,000 <- standard-web-hosting  (was ₦60,000)
     *   Business ₦90,000 <- business-hosting      (was ₦90,000)
     */
    private const SLUG_PINS = [
        'Private Ltd Company Registration' => 'private-ltd-incorporation-filing',
        'Public Ltd Company Registration' => 'plc-incorporation-filing',
        'Limited Liability Partnership' => 'llp-registration-filing',
        'Incorporated Trustees Registration' => 'incorporated-trustees-registration-filing',
        'Trademark Registration' => 'trademark-registration-filing',
        'Starter Web Hosting (Yearly)' => 'basic-hosting',
        'Basic Web Hosting (Yearly)' => 'standard-hosting',
        'Standard Web Hosting (Yearly)' => 'standard-web-hosting',
        'Business Web Hosting (Yearly)' => 'business-hosting',
        'Mailroom Scanning & Forwarding' => 'digital-mailroom-service',
        'Bookkeeping' => 'monthly-bookkeeping',
        'Free Trade Eligibility Assessment' => 'eligibility-assessment',
    ];

    /**
     * Services that are not in the document but are kept, because the code
     * addresses them by slug: slug => [name, service type slug, nav group].
     * Service::DOMAIN_ONLY_SLUG drives the homepage domain search, the cart
     * and the "domain only" checkout, and PackageSeeder bundles it into the
     * Domain Registration Package. An existing row is only re-activated, never
     * edited. Empty this list to remove it as well.
     */
    private const CARRIED_OVER = [
        'domain-name-registration' => ['Domain Name Registration', 'domain-hosting', 'Web & Digital Infrastructure'],
    ];

    /** lucide icon for a newly created service, by type (as in ServiceSeeder). */
    private const TYPE_ICONS = [
        'business-name' => 'Store',
        'private-limited-company' => 'Building2',
        'public-limited-company' => 'Landmark',
        'limited-liability-partnership' => 'Handshake',
        'incorporated-trustees-ngo' => 'HeartHandshake',
        'trademark' => 'Copyright',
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
        'import-licence' => 'Truck',
    ];

    /** @var array<int, int> ids of every service this run defines */
    private array $kept = [];

    /** @var array<string, int> nav group name => service_groups.id */
    private array $groupIds = [];

    public function run(): void
    {
        $this->kept = [];
        $this->groupIds = [];

        DB::transaction(function (): void {
            $this->call([ServiceTypeSeeder::class]);

            $phaseIds = $this->ensurePhases();
            $this->ensureGroups($phaseIds);
            $this->ensureImportLicenceType($phaseIds['grow']);

            // Type -> phase defaults (the fallback for a service with no group).
            $this->call([ServiceTypePhaseSeeder::class]);

            $this->seedServices();
            $this->carryOver();
            $this->removeOthers();

            $this->call([
                ServiceTypeIntakeSchemaSeeder::class,
                ServiceIntakeSchemaOverridesSeeder::class,
                ServiceIntakeFormSeeder::class,
            ]);
        });
    }

    /** @return array<string, int> phase slug => id */
    private function ensurePhases(): array
    {
        $ids = [];
        $position = 0;

        foreach (self::PHASES as $slug => [$name, $tagline, $description, $accent]) {
            $phase = ServicePhase::firstOrCreate(
                ['slug' => $slug],
                [
                    'name' => $name,
                    'tagline' => $tagline,
                    'description' => $description,
                    'accent' => $accent,
                    'is_active' => true,
                    'sort_order' => $position,
                ]
            );

            if (! $phase->is_active) {
                $phase->update(['is_active' => true]);
            }

            $ids[$slug] = (int) $phase->id;
            $position++;
        }

        return $ids;
    }

    /** Groups are ordered inside their phase by first appearance in the document. */
    private function ensureGroups(array $phaseIds): void
    {
        $position = [];

        foreach ($this->catalogue() as $row) {
            $groupName = $row[0];

            if (isset($this->groupIds[$groupName])) {
                continue;
            }

            if (! isset(self::NAV_GROUPS[$groupName])) {
                throw new \RuntimeException("ServiceCatalogueDocumentSeeder: unknown nav group \"{$groupName}\".");
            }

            [$phaseSlug, $groupSlug] = self::NAV_GROUPS[$groupName];
            $order = $position[$phaseSlug] ?? 0;
            $position[$phaseSlug] = $order + 1;

            $group = ServiceGroup::updateOrCreate(
                ['slug' => $groupSlug],
                [
                    'service_phase_id' => $phaseIds[$phaseSlug],
                    'name' => $groupName,
                    'is_active' => true,
                    'sort_order' => $order,
                ]
            );

            $this->groupIds[$groupName] = (int) $group->id;
        }
    }

    /** The document has an "Import License" section; no type exists for it yet. */
    private function ensureImportLicenceType(int $growPhaseId): void
    {
        $type = ServiceType::withTrashed()->firstOrNew(['slug' => 'import-licence']);

        if (! $type->exists) {
            $type->name = 'Import Licence';
            $type->sort_order = (int) ServiceType::withTrashed()->max('sort_order') + 1;
        }

        $type->is_active = true;
        $type->service_phase_id = $growPhaseId;
        $type->save();

        if ($type->trashed()) {
            $type->restore();
        }
    }

    private function seedServices(): void
    {
        $typeIds = ServiceType::pluck('id', 'slug');
        $positionInGroup = [];

        foreach ($this->catalogue() as $index => $row) {
            [$groupName, $name, $price, $typeSlug] = $row;
            $extras = $row[4] ?? null;

            if (! isset($typeIds[$typeSlug])) {
                throw new \RuntimeException("ServiceCatalogueDocumentSeeder: service type \"{$typeSlug}\" not found for \"{$name}\".");
            }

            $slug = self::SLUG_PINS[$name] ?? Str::slug($name);
            $service = Service::withTrashed()->where('slug', $slug)->first();

            if (! $service) {
                $service = new Service([
                    'reference' => $this->nextReference(),
                    'slug' => $slug,
                    'icon' => self::TYPE_ICONS[$typeSlug] ?? null,
                ]);
            } elseif ($service->trashed()) {
                $service->restore(); // the document is the source of truth
            }

            $position = $positionInGroup[$groupName] ?? 0;
            $positionInGroup[$groupName] = $position + 1;

            $service->fill([
                'name' => $name,
                'service_type_id' => $typeIds[$typeSlug],
                'service_group_id' => $this->groupIds[$groupName],
                'price' => $price,
                'is_active' => true,
                'sort_order' => $index,
                'group_sort_order' => $position,
            ]);

            if ($extras) {
                $current = is_array($service->page_extras) ? $service->page_extras : [];
                $service->page_extras = array_merge($current, $extras);
            }

            $service->save();

            $this->kept[(int) $service->id] = (int) $service->id;
        }
    }

    private function carryOver(): void
    {
        $typeIds = ServiceType::pluck('id', 'slug');
        $next = count($this->catalogue());

        foreach (self::CARRIED_OVER as $slug => [$name, $typeSlug, $groupName]) {
            $service = Service::withTrashed()->where('slug', $slug)->first();

            if (! $service) {
                $service = Service::create([
                    'reference' => $this->nextReference(),
                    'service_type_id' => $typeIds[$typeSlug] ?? null,
                    'service_group_id' => $this->groupIds[$groupName] ?? null,
                    'name' => $name,
                    'slug' => $slug,
                    'icon' => self::TYPE_ICONS[$typeSlug] ?? null,
                    'price' => null,
                    'is_active' => true,
                    'sort_order' => $next,
                    'group_sort_order' => 100,
                ]);
            } else {
                if ($service->trashed()) {
                    $service->restore();
                }

                $service->forceFill(['is_active' => true])->save();
            }

            $next++;
            $this->kept[(int) $service->id] = (int) $service->id;

            $this->command?->warn("ServiceCatalogueDocumentSeeder: kept \"{$slug}\" although it is not in the document (the code depends on it).");
        }
    }

    private function removeOthers(): void
    {
        if ($this->kept === []) {
            $this->command?->warn('ServiceCatalogueDocumentSeeder: no services were defined -- nothing removed.');

            return;
        }

        $extra = Service::whereNotIn('id', array_values($this->kept))->orderBy('id')->get();

        foreach ($extra as $service) {
            $service->forceFill(['is_active' => false])->save();
            $service->delete(); // soft delete: orders keep their service_id
        }

        $this->command?->info(sprintf(
            'ServiceCatalogueDocumentSeeder: %d services from the document, %d other services removed.',
            count($this->kept),
            $extra->count(),
        ));

        if ($extra->isNotEmpty()) {
            $this->command?->line('Removed: ' . $extra->pluck('name')->implode(', '));
        }
    }

    /** Next free "SVC-###", same scheme as the other catalogue seeders. */
    private function nextReference(): string
    {
        $n = (int) (Service::withTrashed()->max('id') ?? 0) + 1;

        while (Service::withTrashed()->where('reference', sprintf('SVC-%03d', $n))->exists()) {
            $n++;
        }

        return sprintf('SVC-%03d', $n);
    }

    /**
     * Every service in the document, in document order:
     * [nav group, name, price (null = Quote, 0 = Free), service type slug, extras?]
     * Page order is START, OPERATE, GROW; the comments give the document's
     * own section heading.
     *
     * @return array<int, array>
     */
    private function catalogue(): array
    {
        return [
            // START › Company Formation
            ['Company Formation', 'CAC Name Search & Reservation', 2000, 'business-name'],
            ['Company Formation', 'Business Name Registration Filing', 25000, 'business-name'],
            ['Company Formation', 'Private Ltd Company Registration', 60000, 'private-limited-company'],
            ['Company Formation', 'Public Ltd Company Registration', 80000, 'public-limited-company'],
            ['Company Formation', 'Limited Liability Partnership', 70000, 'limited-liability-partnership'],
            ['Company Formation', 'Incorporated Trustees Registration', 200000, 'incorporated-trustees-ngo'],
            ['Company Formation', 'Corporate Seal', 20000, 'corporate-secretarial'],

            // START › Trademark
            ['Intellectual Property', 'Trademark Search', 8000, 'trademark'],
            ['Intellectual Property', 'Trademark Registration', 160000, 'trademark'],
            ['Intellectual Property', 'Patent Registration', 160000, 'intellectual-property-protection'],

            // START › Tax & Regulatory Registration
            ['Tax & Regulatory Registration', 'TIN Registration', 8000, 'tin-vat'],
            ['Tax & Regulatory Registration', 'Tax Clearance Certificate Processing', null, 'tax-advisory-regularization'],

            // START › Branding
            ['Branding & Design', 'Logo Design', 40000, 'branding'],
            ['Branding & Design', 'Brand Identity Guide', 35000, 'branding'],
            ['Branding & Design', 'Business Card Design', null, 'branding'],
            ['Branding & Design', 'Letterhead Templates', 12000, 'branding'],
            ['Branding & Design', 'Social Media Kit', null, 'branding'],
            ['Branding & Design', 'Flyer Design', 10000, 'branding'],
            ['Branding & Design', 'Brochure Design', null, 'branding'],
            ['Branding & Design', 'Mock-ups', null, 'branding'],

            // START › Domain & Hosting
            ['Web & Digital Infrastructure', 'Website Development', null, 'domain-hosting'],
            ['Web & Digital Infrastructure', 'Google Workspace / Microsoft 365 Email Setup', 15000, 'domain-hosting'],
            ['Web & Digital Infrastructure', 'Standard Web Hosting (Yearly)', 60000, 'domain-hosting'],
            ['Web & Digital Infrastructure', 'Basic Web Hosting (Yearly)', 40000, 'domain-hosting'],
            ['Web & Digital Infrastructure', 'Business Web Hosting (Yearly)', 90000, 'domain-hosting'],
            ['Web & Digital Infrastructure', 'Starter Web Hosting (Yearly)', 20000, 'domain-hosting'],

            // START › Corporate Banking
            ['Tax & Regulatory Registration', 'Banking Integration & Onboarding', 20000, 'corporate-banking'],
            ['Tax & Regulatory Registration', 'Consent-Driven Banking Referrals', 0, 'corporate-banking'],

            // OPERATE › Address
            ['Workspace & Office Solutions', 'Virtual Office Address', null, 'address'],
            ['Workspace & Office Solutions', 'Physical Office Address', null, 'address'],
            ['Mail & Communication Services', 'Mailroom Scanning & Forwarding', null, 'address'],
            ['Workspace & Office Solutions', 'Meeting Room', 8000, 'address', ['price_unit' => 'per hour']],
            ['Mail & Communication Services', 'Mail Collection', 0, 'address'],
            ['Workspace & Office Solutions', 'Coworking Spaces', null, 'address'],
            ['Mail & Communication Services', 'Mail Forwarding', null, 'virtual-address'],

            // OPERATE › HR Operations
            ['HR & Employment', 'Standardized Employment Contract Template', 20000, 'hr-operations'],
            ['HR & Employment', 'Employee Handbooks', 10000, 'hr-operations'],
            ['HR & Employment', 'Non-Disclosure Agreement Template', 20000, 'hr-operations'],
            ['HR & Employment', 'Staff Code of Conduct Templates', 10000, 'hr-operations'],

            // OPERATE › Accounting
            ['Accounting & Payroll', 'Bookkeeping', null, 'accounting'], // blank in the document
            ['Accounting & Payroll', 'Ledger Maintenance', null, 'accounting'], // blank in the document
            ['Accounting & Payroll', 'Tax Audit', null, 'accounting'], // blank in the document

            // OPERATE › Post Incorporation
            ['Post Incorporation', 'Change of Company Address', 20000, 'corporate-secretarial'],
            ['Post Incorporation', 'Change of Company Director', 20000, 'corporate-secretarial'],
            ['Post Incorporation', 'Change of Company Secretary', 20000, 'corporate-secretarial'],
            ['Post Incorporation', 'Change Of Name', 20000, 'corporate-secretarial'],
            ['Post Incorporation', 'Alteration Of Memorandum', 20000, 'corporate-secretarial'],
            ['Post Incorporation', 'Conversion / Re-registration of Company', 25000, 'corporate-secretarial'],
            ['Post Incorporation', 'Increase & Reduction of Share Capital', 20000, 'corporate-secretarial'],
            ['Post Incorporation', 'Transfer of Shares', 15000, 'corporate-secretarial'],
            ['Post Incorporation', 'Transmission / Transfer / Surrender / New Allotment of Shares', 15000, 'corporate-secretarial'],
            ['Post Incorporation', 'Notice Of Change in Details Of PSC', 20000, 'corporate-secretarial'],
            ['Post Incorporation', 'Notice Of Change In Particulars Of Director', 20000, 'corporate-secretarial'],
            ['Post Incorporation', 'Notice of Change of PSC', 20000, 'corporate-secretarial'],

            // OPERATE › Compliance, License & Regulatory
            ['Compliance & Regulatory', 'PENCOM License', null, 'compliance-license-regulatory'],
            ['Compliance & Regulatory', 'NDPA Compliance Filing', 600000, 'data-protection-governance'],
            ['Compliance & Regulatory', 'Annual Returns', 20000, 'compliance-license-regulatory'],
            ['Compliance & Regulatory', 'ITF', null, 'compliance-license-regulatory'],
            ['Compliance & Regulatory', 'NSITF', null, 'compliance-license-regulatory'],
            ['Compliance & Regulatory', 'SCUML Registration', 50000, 'incorporated-trustees-ngo'],
            ['Compliance & Regulatory', 'BPP', null, 'compliance-license-regulatory'],

            // OPERATE › Business Technology
            ['Business Technology', 'Business Process Automation', null, 'business-technology'],
            ['Business Technology', 'ERP Implementation', null, 'business-technology'],
            ['Business Technology', 'Point of Sale (POS) System', null, 'business-technology'],

            // GROW › Digital Marketing
            ['Digital Marketing', 'SEO Optimization (Monthly)', 50000, 'digital-marketing'],
            ['Digital Marketing', 'Social Media Management (Monthly)', 200000, 'digital-marketing'],
            ['Digital Marketing', 'Paid Advertising', null, 'digital-marketing'],
            ['Digital Marketing', 'Email Marketing', null, 'digital-marketing'],
            ['Digital Marketing', 'Content Marketing', null, 'digital-marketing'],
            ['Digital Marketing', 'Full Digital Marketing Package', 300000, 'digital-marketing'],

            // GROW › Export License
            ['International Trade & Export', 'NEPC Registration', null, 'export-licence'],
            ['International Trade & Export', 'Exporter Certificate', null, 'export-licence'],
            ['International Trade & Export', 'NAFDAC Advisory Support', null, 'export-licence'],
            ['International Trade & Export', 'Product Compliance & Permits', null, 'export-licence'],

            // GROW › Free Trade Enterprise
            ['International Trade & Export', 'Free Trade Eligibility Assessment', null, 'free-trade-enterprise'],
            ['International Trade & Export', 'Documentation Support', null, 'free-trade-enterprise'],
            ['International Trade & Export', 'Permit Application', null, 'free-trade-enterprise'],
            ['International Trade & Export', 'Trade License', null, 'free-trade-enterprise'],

            // GROW › Import License
            ['International Trade & Export', 'SONCAP certification coordination for applicable products', null, 'import-licence'],
            ['International Trade & Export', 'Import Documentation & Compliance', null, 'import-licence'],
            ['International Trade & Export', 'Customs Clearance & Delivery', null, 'import-licence'],
            ['International Trade & Export', 'Import Business Support', null, 'import-licence'],

            // GROW › Business Growth & Advisory
            ['Business Growth & Advisory', 'Business Development Support', null, 'business-growth-advisory'],
            ['Business Growth & Advisory', 'Business Growth', 50000, 'business-growth-advisory'],
            ['Business Growth & Advisory', 'Business Process Improvement', 50000, 'business-growth-advisory'],
            ['Business Growth & Advisory', 'Business Strategy', null, 'business-growth-advisory'],
        ];
    }
}
