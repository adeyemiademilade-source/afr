<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ServiceType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class ServiceTypeController extends Controller
{
    public function index(Request $request): Response
    {
        $serviceTypes = ServiceType::query()
            ->withCount('services')
            ->when($request->string('search')->toString(), function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('slug', 'like', "%{$search}%");
                });
            })
            ->when($request->boolean('with_trashed'), fn ($q) => $q->withTrashed())
            ->orderBy('sort_order')
            ->orderBy('name')
            ->paginate($request->integer('per_page', 25))
            ->withQueryString();

        return Inertia::render('admin/service-types/Index', [
            'serviceTypes' => $serviceTypes,
            'filters' => $request->only(['search']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        ServiceType::create([
            ...$validated,
            'slug' => Str::slug($validated['name']),
        ]);

        return back();
    }

    public function update(Request $request, ServiceType $serviceType): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        if (isset($validated['name'])) {
            $validated['slug'] = Str::slug($validated['name']);
        }

        $serviceType->update($validated);

        return back();
    }

    public function destroy(ServiceType $serviceType): RedirectResponse
    {
        $serviceType->delete();

        return back();
    }

    /**
     * Not type-hinted to ServiceType — implicit route-model binding
     * excludes soft-deleted rows by default, which would 404 before this
     * method ever ran for the one case (restoring) where the row is
     * guaranteed to already be trashed. Fetching it manually with
     * withTrashed() sidesteps that without needing ->withTrashed() added
     * to the route definition itself.
     */
    public function restore(int $serviceType): RedirectResponse
    {
        ServiceType::withTrashed()->findOrFail($serviceType)->restore();

        return back();
    }

    public function toggleActive(ServiceType $serviceType): RedirectResponse
    {
        $serviceType->update(['is_active' => ! $serviceType->is_active]);

        return back();
    }
}