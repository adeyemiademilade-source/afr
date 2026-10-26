<?php

namespace Database\Seeders;

use App\Models\Service;
use App\Models\ServiceGroup;
use App\Models\ServicePhase;
use App\Models\ServiceType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Brings the services catalogue in line with two Word forms:
 *
 *   - DASformation-Client-Intake-Form.docx  -> "Branding & Design" and
 *     "Digital Marketing" services: what each covers, timeline, starting
 *     price (the docx's "Quote on request" = price null).
 *   - Post_Incorporation_Form.docx          -> the "Post Incorporation"
 *     services (alteration of memorandum, change of name, share transfers,
 *     PSC notices ...): one description per service built from what the
 *     form collects.
 *
 * Every service is (1) created if it doesn't exist yet, (2) updated, and
 * (3) filed under its service group + phase. Because the header Services
 * dropdown is built from exactly that group -> phase tree
 * (resources/js/constants/service-phases.js buildPhases()), and the admin
 * Services screen edits those same rows (including their group), what the
 * admin sees is what the dropdown shows.
 *
 * Rules:
 *   - Idempotent -- safe on a live database:
 *       php artisan db:seed --class=ServiceCatalogueSyncSeeder
 *     (the 2026_10_23_100000 migration also runs it once on deploy).
 *   - Existing names/slugs are never changed (links and intake forms are
 *     keyed on them); a service the admin soft-deleted stays deleted.
 *   - `overwrite` sections replace price + description with the form's;
 *     other sections only fill a blank description (prices stay as set).
 *   - The timeline is stored as services.page_extras.timeline, merged into
 *     any benefits/faqs already there; the service page shows it.
 *   - Services in these groups that are NOT in the forms are kept but
 *     pushed below the form's services (group_sort_order + 100).
 */
class ServiceCatalogueSyncSeeder extends Seeder
{
    public function run(): void
    {
        $typeIds = ServiceType::pluck('id', 'slug');

        foreach ($this->catalogue() as $section) {
            $group = $this->ensureGroup($section);

            if (! $group) {
                $this->command?->warn("ServiceCatalogueSyncSeeder: phase \"{$section['phase']}\" not found -- skipped \"{$section['name']}\".");

                continue;
            }

            $handled = [];

            foreach ($section['services'] as $index => $item) {
                $slug = Str::slug($item['name']);
                $service = Service::withTrashed()->where('slug', $slug)->first();

                if ($service?->trashed()) {
                    $service->restore(); // seeder is the source of truth
                }

                if (! $service) {
                    $service = Service::create([
                        'reference' => $this->nextReference(),
                        'service_type_id' => isset($item['type']) ? ($typeIds[$item['type']] ?? null) : null,
                        'name' => $item['name'],
                        'slug' => $slug,
                        'price' => $item['price'] ?? null,
                        'is_active' => true,
                        'sort_order' => 1000 + $index,
                    ]);
                }

                // The seeder replaces what is in the database: price and
                // description always come from the catalogue below.
                if (array_key_exists('price', $item)) {
                    $service->price = $item['price'];
                }

                if (isset($item['description'])) {
                    $service->description = $item['description'];
                }

                $service->is_active = true;

                if (isset($item['timeline'])) {
                    $extras = is_array($service->page_extras) ? $service->page_extras : [];
                    $extras['timeline'] = $item['timeline'];
                    $service->page_extras = $extras;
                }

                $service->service_group_id = $group->id;
                $service->group_sort_order = $index;
                $service->save();

                $handled[] = $service->id;
                ServiceCatalogueReplaceSeeder::keep($service);
            }

            // Anything else already filed in this group (not in the forms)
            // is kept, but listed after the form's own services.
            Service::where('service_group_id', $group->id)
                ->whereNotIn('id', $handled)
                ->where('group_sort_order', '<', 100)
                ->get()
                ->each(fn (Service $s) => $s->forceFill(['group_sort_order' => 100 + (int) $s->group_sort_order])->save());
        }
    }

    private function ensureGroup(array $section): ?ServiceGroup
    {
        $group = ServiceGroup::where('slug', $section['group'])->first();

        if ($group) {
            return $group;
        }

        $phase = ServicePhase::where('slug', $section['phase'])->first();

        if (! $phase) {
            return null;
        }

        return ServiceGroup::create([
            'service_phase_id' => $phase->id,
            'name' => $section['name'],
            'slug' => $section['group'],
            'is_active' => true,
            'sort_order' => (int) ServiceGroup::where('service_phase_id', $phase->id)->max('sort_order') + 1,
        ]);
    }

    /** Next free "SVC-###" -- same scheme as ServicePhaseSeeder. */
    private function nextReference(): string
    {
        $n = (int) (Service::withTrashed()->max('id') ?? 0) + 1;

        while (Service::withTrashed()->where('reference', sprintf('SVC-%03d', $n))->exists()) {
            $n++;
        }

        return sprintf('SVC-%03d', $n);
    }

    /**
     * Group slugs/names match ServicePhaseSeeder so nothing is duplicated.
     * `type` is only used when a service has to be created.
     */
    private function catalogue(): array
    {
        return [
            [
                'phase' => 'start',
                'group' => 'branding-design',
                'name' => 'Branding & Design',
                'overwrite' => true,
                'services' => [
                    ['name' => 'Logo Design', 'price' => 40000, 'timeline' => '2 – 3 Days', 'type' => 'branding',
                        'description' => 'Custom logo, files for digital and print, one revision round.'],
                    ['name' => 'Flyer Design', 'price' => 10000, 'timeline' => '2 – 3 Days', 'type' => 'branding',
                        'description' => 'A well designed company flyer showcasing services.'],
                    ['name' => 'Brochure Design', 'price' => 25000, 'timeline' => '2 – 5 Days', 'type' => 'branding',
                        'description' => 'A comprehensive company brochure.'],
                    ['name' => 'Mock-ups', 'price' => null, 'timeline' => '2 – 5 Days', 'type' => 'branding',
                        'description' => 'T-Shirt, Caps, Bags, Letter-head, Company tag, etc.'],
                    ['name' => 'Brand Identity Guide', 'price' => 35000, 'timeline' => '2 – 4 Days', 'type' => 'branding',
                        'description' => 'Colours, typography and usage rules in one guide.'],
                    ['name' => 'Business Card Design', 'price' => 10000, 'timeline' => '2 – 3 Days', 'type' => 'branding',
                        'description' => 'Double-sided, print-ready card design.'],
                    ['name' => 'Business Card Layout', 'price' => 10000, 'timeline' => '2 – 3 Days', 'type' => 'branding',
                        'description' => 'Print layout for staff cards.'],
                    ['name' => 'Letterhead Templates', 'price' => 8000, 'timeline' => '1 – 2 Days', 'type' => 'branding',
                        'description' => 'Print-ready and editable letterheads.'],
                    ['name' => 'Business Development Publication', 'price' => 30000, 'timeline' => '2 – 5 Days', 'type' => 'branding',
                        'description' => 'Company profile, capability statement or similar.'],
                    ['name' => 'Social Media Kit', 'price' => 25000, 'timeline' => '2 – 5 Days', 'type' => 'branding',
                        'description' => 'Profile images, covers and post templates.'],
                    ['name' => 'Full Brand Kit', 'price' => 150000, 'timeline' => '2 – 7 Days', 'type' => 'branding',
                        'description' => 'The complete identity set in one package.'],
                ],
            ],
            [
                'phase' => 'grow',
                'group' => 'digital-marketing',
                'name' => 'Digital Marketing',
                'overwrite' => true,
                'services' => [
                    ['name' => 'SEO Optimization (Monthly)', 'price' => 45000, 'timeline' => 'Monthly', 'type' => 'digital-marketing',
                        'description' => 'Rank higher on Google for what customers search. Billed monthly.'],
                    ['name' => 'Social Media Management (Monthly)', 'price' => 60000, 'timeline' => 'Monthly', 'type' => 'digital-marketing',
                        'description' => 'Planning, design, posting and community care. Billed monthly.'],
                    ['name' => 'Paid Advertising', 'price' => null, 'timeline' => 'Monthly', 'type' => 'digital-marketing',
                        'description' => 'Meta, Google or LinkedIn campaigns. Quoted on request; ad spend is paid to the platforms on top.'],
                    ['name' => 'Email Marketing', 'price' => 30000, 'timeline' => 'Monthly', 'type' => 'digital-marketing',
                        'description' => 'Newsletters and campaigns to your customer list.'],
                    ['name' => 'Content Marketing', 'price' => 40000, 'timeline' => 'Monthly', 'type' => 'digital-marketing',
                        'description' => 'Articles, guides and posts that bring in leads.'],
                    ['name' => 'Full Digital Marketing Package', 'price' => 150000, 'timeline' => 'Monthly', 'type' => 'digital-marketing',
                        'description' => 'SEO, social, email and content together.'],
                ],
            ],
            [
                'phase' => 'operate',
                'group' => 'post-incorporation',
                'name' => 'Post Incorporation',
                'overwrite' => false,
                'services' => [
                    ['name' => 'Alteration Of Memorandum', 'type' => 'corporate-secretarial',
                        'description' => 'Alter your company\'s memorandum by adding or removing objects, filed with CAC on the strength of a special resolution. You provide the company details, the objects to add or remove, the date of the special resolution, and the resolution on company letterhead.'],
                    ['name' => 'Change Of Name', 'type' => 'corporate-secretarial',
                        'description' => 'Change your company\'s registered name. Give us up to three proposed new names, the date of the special resolution, and the resolution on company letterhead.'],
                    ['name' => 'Change of Company Secretary', 'type' => 'corporate-secretarial',
                        'description' => 'Appoint a new company secretary and file it with CAC. We collect the secretary\'s names, date of birth, gender, nationality, contact and service address, means of ID (NIN), signature and an ordinary resolution passed by the company.'],
                    ['name' => 'Conversion / Re-registration of Company', 'type' => 'corporate-secretarial',
                        'description' => 'Convert or re-register your company as a different company type. Provide the new company type and proposed name, resolution date, issued share capital, the authorising director and the signed resolution.'],
                    ['name' => 'Increase & Reduction of Share Capital', 'type' => 'corporate-secretarial',
                        'description' => 'Increase or reduce your company\'s issued share capital. Provide the old and new share capital, type of shares (ordinary, preferred or founders), number of share divisions, price per share, resolution and court-order dates, with the special resolution, court order and minutes of the meeting.'],
                    ['name' => 'Transfer of Shares', 'type' => 'corporate-secretarial',
                        'description' => 'Record a transfer of shares from one shareholder to another: a corporate, foreign, existing, individual or government-agency shareholder. The documents required depend on who the shares are moving to.'],
                    ['name' => 'Transmission / Transfer / Surrender / New Allotment of Shares', 'type' => 'corporate-secretarial',
                        'description' => 'File a transmission, transfer, surrender or fresh allotment of shares to an existing or individual shareholder. The documents required depend on who the shares are moving to.'],
                    ['name' => 'Notice Of Change in Details Of PSC', 'type' => 'corporate-secretarial',
                        'description' => 'Notify CAC of a change in the details of a person with significant control (PSC): identity, service and residential addresses, tax residency, PEP status and the interest held.'],
                    ['name' => 'Notice Of Change In Particulars Of Director', 'type' => 'corporate-secretarial',
                        'description' => 'Update a director\'s particulars with CAC: name details, phone, email, address, nationality, gender, business occupation or signature.'],
                    ['name' => 'Notice of Change of PSC', 'type' => 'corporate-secretarial',
                        'description' => 'Notify CAC of a new person with significant control (PSC), with their identity, addresses, tax details, PEP status, direct or indirect interest, voting rights and any right to appoint or remove a majority of the directors.'],
                    ['name' => 'NDPA Compliance Audit Return', 'type' => 'data-protection-governance',
                        'description' => 'File your company\'s NDPA compliance audit return with the NDPC, covering your company details, whether you are a registered data processor and the number of departments.'],
                ],
            ],
        ];
    }
}
