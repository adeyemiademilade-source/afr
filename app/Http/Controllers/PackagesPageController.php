<?php

namespace App\Http\Controllers;

use App\Models\Package;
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
        return Inertia::render('packages', [
            'packages' => $this->activePackages(),
            'services' => $this->activeServices(),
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
     * add-on marketplace on both pages.
     */
    public static function activeServices(): Collection
    {
        return Service::where('is_active', true)
            ->with('serviceType')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'reference', 'name', 'description', 'price', 'service_type_id']);
    }
}