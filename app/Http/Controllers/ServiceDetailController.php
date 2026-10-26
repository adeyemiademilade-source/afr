<?php

namespace App\Http\Controllers;

use App\Models\Page;
use App\Models\Service;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Public service detail page ("Add to cart" + related services) — see
 * service-detail-pages-handover.md for the full design note this
 * implements. Reads the same live `Service` rows
 * PackagesPageController::activeServices() and the order wizard already
 * read, so this page's price/description/CTA can never drift from what
 * the nav dropdown, /packages, or the order wizard show for the same
 * service (same "one source of truth" reasoning as the nav-dropdown
 * price fix referenced in the handover).
 *
 * "Add to cart" itself deliberately does NOT introduce a new cart
 * concept — per the handover's §2 "Option A", it hands the selected
 * service straight to the existing OrderWizard/OrderModal flow (the
 * same buildServiceSnapshot() pattern /services' "Get started" cards
 * already use), one service at a time. Upgrading to a real multi-item
 * cart (§2 "Option B") is a separate, backend-owned decision.
 */
class ServiceDetailController extends Controller
{
    public function show(Service $service): Response
    {
        abort_unless($service->is_active, 404);

        $service->load('serviceType:id,name,slug,intake_schema');

        // "Related / addon services" below the fold: other active
        // services in the same category (service_type_id), plus any
        // service this one is bundled with under a shared package (the
        // package_service pivot — the same relation buildComparisonGroups()
        // in package-display.js already reads) as a stronger "people
        // also get" signal than category alone. Both come from real
        // relations/queries rather than a hand-picked list, per the
        // handover's §4.
        $siblingIds = Service::where('is_active', true)
            ->where('service_type_id', $service->service_type_id)
            ->where('id', '!=', $service->id)
            ->pluck('id');

        $bundledIds = DB::table('package_service')
            ->whereIn('package_id', function ($query) use ($service) {
                $query->select('package_id')
                    ->from('package_service')
                    ->where('service_id', $service->id);
            })
            ->where('service_id', '!=', $service->id)
            ->pluck('service_id');

        $related = Service::where('is_active', true)
            ->whereIn('id', $siblingIds->merge($bundledIds)->unique())
            ->with('serviceType:id,name,slug,intake_schema')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->limit(8)
            ->get([
                'id', 'reference', 'service_type_id', 'name', 'slug', 'icon',
                'description', 'price', 'intake_schema', 'search_override',
            ]);

        // Surrounding copy (headings, steps, badges) is editable under
        // Website pages > Service detail; the service itself stays live.
        $page = Page::where('slug', 'service-detail')->where('is_published', true)->first();

        return Inertia::render('service-detail', [
            'service' => $service,
            'related' => $related,
            'sections' => $page?->sectionsForRender() ?? [],
        ]);
    }
}
