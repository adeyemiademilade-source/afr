<?php

namespace App\Http\Controllers;

use App\Models\Package;
use App\Models\Page;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Public package detail page — the "Formation packages" nav's
 * registration-type items already link straight to their cheapest
 * matching service's own /services/{slug} page (see header-3.jsx's
 * withLivePricing/cheapestServiceForType); this is the equivalent
 * destination for that same menu's "Compare plans" group, which links
 * to a specific Package instead of a Service.
 *
 * Deliberately mirrors ServiceDetailController's shape (same "load the
 * live catalogue row, no separate copy of price/description" reasoning)
 * so the two detail pages stay in lockstep — same hero/price-panel/
 * benefits/FAQ/related layout, just package-shaped data.
 */
class PackageDetailController extends Controller
{
    public function show(Package $package): Response
    {
        abort_unless($package->is_active, 404);

        $package->load(['services' => function ($query) {
            $query->orderByPivot('sort_order')->with('serviceType:id,name,slug');
        }]);

        // "You may also like" below the fold: other active packages of
        // the same registration type (service_type enum column, not a
        // real FK — see Package::SERVICE_TYPE_SLUGS), same idea as
        // ServiceDetailController's sibling-services query.
        $related = Package::where('is_active', true)
            ->where('service_type', $package->service_type)
            ->where('id', '!=', $package->id)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->limit(4)
            ->get();

        // Surrounding copy (headings, steps, badges) is editable under
        // Website pages > Package detail; the package itself stays live.
        $page = Page::where('slug', 'package-detail')->where('is_published', true)->first();

        return Inertia::render('package-detail', [
            'package' => $package,
            'related' => $related,
            'sections' => $page?->sectionsForRender() ?? [],
        ]);
    }
}
