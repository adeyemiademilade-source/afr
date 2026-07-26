<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Service;
use App\Models\ServiceType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class ServiceController extends Controller
{
    public function index(Request $request): Response
    {
        $services = Service::query()
            ->with('serviceType')
            ->when($request->string('search')->toString(), function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('reference', 'like', "%{$search}%");
                });
            })
            ->when($request->filled('service_type_id'), fn ($q) => $q->where('service_type_id', $request->integer('service_type_id')))
            ->when($request->boolean('with_trashed'), fn ($q) => $q->withTrashed())
            ->orderBy('sort_order')
            ->orderBy('name')
            ->paginate($request->integer('per_page', 25))
            ->withQueryString();

        return Inertia::render('admin/services/Index', [
            'services' => $services,
            'serviceTypes' => ServiceType::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'filters' => $request->only(['search', 'service_type_id']),
            'analytics' => $this->analytics(),
        ]);
    }

    /**
     * Summary stats shown above the services table. Computed across the
     * whole table so pagination doesn't skew the numbers.
     */
    protected function analytics(): array
    {
        $services = Service::withCount('packages')->get();
        $total = $services->count();
        $active = $services->where('is_active', true)->count();

        $mostUsed = $services->sortByDesc('packages_count')->first();

        return [
            'total' => $total,
            'active' => $active,
            'inactive' => $total - $active,
            'average_price' => $total ? round((float) $services->avg('price'), 2) : 0,
            'most_used' => $mostUsed && $mostUsed->packages_count > 0 ? [
                'name' => $mostUsed->name,
                'reference' => $mostUsed->reference,
                'packages_count' => $mostUsed->packages_count,
            ] : null,
        ];
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'service_type_id' => ['nullable', 'exists:service_types,id'],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'price' => ['required', 'numeric', 'min:0'],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        Service::create([
            ...$validated,
            'reference' => $this->nextReference(),
            'slug' => Str::slug($validated['name']),
        ]);

        return back();
    }

    public function update(Request $request, Service $service): RedirectResponse
    {
        $validated = $request->validate([
            'service_type_id' => ['nullable', 'exists:service_types,id'],
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'price' => ['sometimes', 'required', 'numeric', 'min:0'],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        if (isset($validated['name'])) {
            $validated['slug'] = Str::slug($validated['name']);
        }

        $service->update($validated);

        return back();
    }

    public function destroy(Service $service): RedirectResponse
    {
        $service->delete();

        return back();
    }

    // See ServiceTypeController::restore() for why this isn't type-hinted.
    public function restore(int $service): RedirectResponse
    {
        Service::withTrashed()->findOrFail($service)->restore();

        return back();
    }

    public function toggleActive(Service $service): RedirectResponse
    {
        $service->update(['is_active' => ! $service->is_active]);

        return back();
    }

    private function nextReference(): string
    {
        $last = Service::withTrashed()->max('id') ?? 0;

        return sprintf('SVC-%03d', $last + 1);
    }
}