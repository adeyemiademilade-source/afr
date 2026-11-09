<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Package;
use App\Models\Service;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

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

        $this->assertPricesResolvable(
            $validated['services'] ?? [],
            fn (int $index) => "services.{$index}.price_override",
        );

        $sync = collect($validated['services'] ?? [])->mapWithKeys(fn (array $row) => [
            $row['service_id'] => [
                'price_override' => $row['price_override'] ?? null,
                'quantity' => $row['quantity'] ?? 1,
                'sort_order' => $row['sort_order'] ?? 0,
            ],
        ]);

        $package->services()->sync($sync);
        \App\Support\SharedCatalog::flush();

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

        $this->assertPricesResolvable([$validated], fn () => 'price_override');

        $package->services()->syncWithoutDetaching([
            $validated['service_id'] => [
                'price_override' => $validated['price_override'] ?? null,
                'quantity' => $validated['quantity'] ?? 1,
                'sort_order' => $validated['sort_order'] ?? 0,
            ],
        ]);
        \App\Support\SharedCatalog::flush();

        return back();
    }

    public function detach(Package $package, Service $service): RedirectResponse
    {
        $package->services()->detach($service->id);
        \App\Support\SharedCatalog::flush();

        return back();
    }

    /**
     * Package::getComputedServicesTotalAttribute() throws if a bundled
     * service resolves to neither its own fixed price nor a pivot
     * price_override — see that method's docblock: a variable-priced
     * service (domain registration, custom-scoped web builds, etc.) can
     * only be priced inside a package via an override. That accessor is
     * appended on the model, so the exception isn't confined to checkout
     * — it surfaces on the next admin or public page that so much as
     * lists the package.
     *
     * Catching the same condition here, before the pivot row is saved,
     * turns that into an ordinary validation error on the form that
     * caused it, instead of a site-wide 500 the next time anyone (admin
     * or a visitor) loads a page that touches this package.
     *
     * @param array<int, array{service_id: int, price_override?: ?float}> $rows
     * @param callable(int): string $fieldKey maps a row's position to the
     *        request field name to attach the error to (differs between
     *        sync()'s indexed `services.*` array and attach()'s single row).
     */
    private function assertPricesResolvable(array $rows, callable $fieldKey): void
    {
        if ($rows === []) {
            return;
        }

        $serviceIds = collect($rows)->pluck('service_id');
        $services = Service::whereIn('id', $serviceIds)->get(['id', 'name', 'price'])->keyBy('id');

        $errors = [];

        foreach (array_values($rows) as $index => $row) {
            $hasOverride = array_key_exists('price_override', $row) && $row['price_override'] !== null;
            $service = $services->get($row['service_id']);

            if (! $hasOverride && $service !== null && $service->price === null) {
                $errors[$fieldKey($index)] = "\"{$service->name}\" has no fixed price — set a price override before adding it to this package.";
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }
}