<?php

namespace App\Http\Controllers;

use App\Models\Package;
use App\Models\Page;
use App\Models\Service;
use Illuminate\Database\Eloquent\Collection;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Public marketing pages (packages.tsx, and anywhere pricing-section.jsx
 * is embedded). Distinct from Admin\PackageController, which manages the
 * catalog — this only ever reads active, customer-facing data.
 */
class PackagesPageController extends Controller
{
    public function index(): Response
    {
        // The package list itself stays live from the packages table (as
        // before) — only the surrounding marketing copy (hero, etc.) is
        // pulled from the pages module, so this page's pricing data can't
        // go stale just because someone edited its hero text.
        $page = Page::where('slug', 'packages')->where('is_published', true)->first();

        return Inertia::render('packages', [
            'packages' => $this->activePackages(),
            'services' => $this->activeServices(),
            'sections' => $page?->sectionsForRender() ?? [],
        ]);
    }

    /**
     * Active packages with their bundled services (and each service's
     * type) eager loaded — everything packages.tsx / pricing-section.jsx
     * need to render cards, the feature comparison table, and savings.
     *
     * Public static so it can also be called from HandleInertiaRequests
     * to share the same data with pricing-section.jsx wherever it's
     * embedded, without duplicating this query in another controller.
     */
    public static function activePackages(): Collection
    {
        return Package::where('is_active', true)
            ->with(['services' => function ($query) {
                $query->orderByPivot('sort_order')->with('serviceType');
            }])
            ->orderByDesc('is_featured')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();
    }

    /**
     * Active standalone services, used by the "Need something more?"
     * add-on marketplace on both pages, and (as of the quote-request
     * flow) to collect each selected service's own intake questions.
     *
     * Shared globally via HandleInertiaRequests, this is also the one
     * and only source /services (services.tsx) builds its category
     * sections from — see buildCategoriesFromCatalog() there. That page
     * used to keep its own hand-written copy of every service's title,
     * icon, description and "what you get" bullets (originally seeded
     * from services_categories.json into the pages module), which meant
     * an admin had to edit a service in two places — Admin > Services
     * for its detail page, and Admin > Website Pages > Services for its
     * card here — for the two to agree, and nothing stopped them
     * drifting apart in between. Grouping this same catalog query by
     * `service_type` (exactly like the nav dropdown's
     * groupServicesByType() already does) means Admin > Services and
     * Admin > Service Types are now the only two places that content
     * lives, and both pages read it live.
     *
     * Column list must include intake_schema and search_override —
     * Service::getIntakeQuestionsAttribute()/getNeedsDomainSearchAttribute()/
     * etc. read those raw columns directly, and Eloquent silently
     * returns null for any column that wasn't selected, which is
     * indistinguishable from a legitimate "no override" null. Leaving
     * them out doesn't error, it just makes every per-service intake
     * override quietly disappear (see OrderWizardController::create(),
     * which documents the same requirement for the order wizard's own
     * service query).
     *
     * `slug` must stay selected too — the "Services" nav dropdown
     * (service-drop-down.jsx) and /services both link each service
     * straight to its own /services/{slug} detail page (see
     * ServiceDetailController), and a missing slug here would make
     * every one of those links silently fall back to a dead "#" href
     * instead of erroring.
     *
     * `icon`, `page_extras` and `detailed_description` must stay
     * selected too — /services reads `icon` for each card's icon (the
     * same lucide-react name Admin > Services already lets an admin
     * set) and `page_extras.benefits` for its "what you get" bullets —
     * the exact same benefits the service's own /services/{slug} page
     * already renders in its "What you get" grid and hero highlights
     * (service-detail.tsx's `heroHighlights`). Leaving any of them out
     * doesn't error, it just makes the corresponding card content
     * silently fall back to a generic icon / an empty bullet list.
     *
     * `serviceType`'s own `description` and `sort_order` must stay
     * selected too — /services reads the first as each category
     * section's overview paragraph (Admin > Service Types' own
     * "description" field) and the second to order categories the same
     * way Admin > Service Types already orders its own listing, instead
     * of falling back to the order services happen to appear in.
     */
    public static function activeServices(): Collection
    {
        return Service::where('is_active', true)
            ->with([
                // service_phase_id + the nested servicePhase let the dropdown
                // list a type directly under its primary category when its
                // services have no explicit service group (see buildPhases()).
                'serviceType:id,name,slug,description,sort_order,intake_schema,service_phase_id',
                'serviceType.servicePhase:id,name,slug,tagline,description,accent,is_active,sort_order',
                // START / OPERATE / GROW nav tree for the Services dropdown
                // (service-drop-down.jsx). service_phase_id must stay
                // selected on the group — Eloquent needs it to attach the
                // nested servicePhase relation.
                'serviceGroup:id,service_phase_id,name,slug,description,is_active,sort_order',
                'serviceGroup.servicePhase:id,name,slug,tagline,description,accent,is_active,sort_order',
            ])
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'reference', 'name', 'slug', 'icon', 'description', 'detailed_description', 'price', 'service_type_id', 'service_group_id', 'group_sort_order', 'intake_schema', 'search_override', 'page_extras']);
    }
}