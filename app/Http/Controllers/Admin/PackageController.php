<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Package;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class PackageController extends Controller
{
    public function index(Request $request): Response
    {
        $packages = Package::query()
            ->when($request->string('service_type')->toString(), fn ($q, $type) =>
                $q->where('service_type', $type)
            )
            ->orderBy('service_type')
            ->orderBy('sort_order')
            ->get();

        return Inertia::render('admin/packages/Index', [
            'packages' => $packages,
        ]);
    }

    public function store(Request $request): \Illuminate\Http\RedirectResponse
    {
        $validated = $this->validated($request);
        $validated['slug'] = Str::slug($validated['name']);

        Package::create($validated);

        return back()->with('status', 'Package created.');
    }

    public function update(Request $request, Package $package): \Illuminate\Http\RedirectResponse
    {
        $validated = $this->validated($request, $package);

        if (isset($validated['name'])) {
            $validated['slug'] = Str::slug($validated['name']);
        }

        $package->update($validated);

        return back()->with('status', 'Package updated.');
    }

    public function destroy(Package $package): \Illuminate\Http\RedirectResponse
    {
        // Soft delete only — packages referenced by historical
        // engagements/orders must stay resolvable for reporting.
        $package->delete();

        return back()->with('status', 'Package archived.');
    }

    private function validated(Request $request, ?Package $package = null): array
    {
        $unique = 'unique:packages,slug' . ($package ? ",{$package->id}" : '');

        return $request->validate([
            'service_type' => ['sometimes', 'in:business_name,private_ltd,plc,llp,ngo_trustee,trademark,reservation,tin_vat,branding,virtual_address,digital_marketing'],
            'name' => ['sometimes', 'string', 'max:255', $unique],
            'description' => ['sometimes', 'nullable', 'string'],
            'price' => ['sometimes', 'numeric', 'min:0'],
            'billing_cycle' => ['sometimes', 'in:one_time,monthly,quarterly,annual'],
            'features' => ['sometimes', 'nullable', 'array'],
            'is_active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);
    }
}
