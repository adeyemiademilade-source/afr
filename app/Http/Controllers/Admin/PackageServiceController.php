<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Package;
use App\Models\Service;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Manages the package_service pivot (price_override, quantity, sort_order).
 *
 * NOTE: every method here calls $package->services() — a BelongsToMany
 * relation this controller assumes exists on the Package model. I don't
 * have your actual Package.php to edit safely, so add this to it:
 *
 *   public function services(): BelongsToMany
 *   {
 *       return $this->belongsToMany(Service::class)
 *           ->withPivot(['price_override', 'quantity', 'sort_order'])
 *           ->withTimestamps();
 *   }
 *
 * (mirrors Service::packages() in app/Models/Service.php). Without it,
 * every route below throws a BadMethodCallException.
 */
class PackageServiceController extends Controller
{
    /**
     * Replace the package's entire service list in one call.
     * Expects: services: [{ service_id, price_override?, quantity?, sort_order? }, ...]
     */
    public function sync(Request $request, Package $package): RedirectResponse
    {
        $validated = $request->validate([
            'services' => ['array'],
            'services.*.service_id' => ['required', 'exists:services,id'],
            'services.*.price_override' => ['nullable', 'numeric', 'min:0'],
            'services.*.quantity' => ['nullable', 'integer', 'min:1'],
            'services.*.sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $sync = collect($validated['services'] ?? [])->mapWithKeys(fn (array $row) => [
            $row['service_id'] => [
                'price_override' => $row['price_override'] ?? null,
                'quantity' => $row['quantity'] ?? 1,
                'sort_order' => $row['sort_order'] ?? 0,
            ],
        ]);

        $package->services()->sync($sync);

        return back();
    }

    /**
     * Attach a single service without disturbing the package's existing list.
     */
    public function attach(Request $request, Package $package): RedirectResponse
    {
        $validated = $request->validate([
            'service_id' => ['required', 'exists:services,id'],
            'price_override' => ['nullable', 'numeric', 'min:0'],
            'quantity' => ['nullable', 'integer', 'min:1'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $package->services()->syncWithoutDetaching([
            $validated['service_id'] => [
                'price_override' => $validated['price_override'] ?? null,
                'quantity' => $validated['quantity'] ?? 1,
                'sort_order' => $validated['sort_order'] ?? 0,
            ],
        ]);

        return back();
    }

    public function detach(Package $package, Service $service): RedirectResponse
    {
        $package->services()->detach($service->id);

        return back();
    }
}