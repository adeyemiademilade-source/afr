<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Package;
use App\Models\Service;
use App\Models\ServiceType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PackageController extends Controller
{
    protected array $serviceTypes = [
        'business_name',
        'private_ltd',
        'plc',
        'llp',
        'ngo_trustee',
        'trademark',
        'reservation',
        'tin_vat',
        'branding',
        'virtual_address',
        'digital_marketing',
    ];

    /**
     * packages.service_type is still a standalone enum column (not the
     * service_type_id FK that services.php uses) — this maps each enum
     * value to its equivalent service_types.slug purely so the filter/
     * select can show a real, admin-editable label instead of the raw
     * enum string. Filtering itself still queries by the enum value.
     */
    protected array $serviceTypeSlugs = [
        'business_name' => 'business-name',
        'private_ltd' => 'private-limited-company',
        'plc' => 'public-limited-company',
        'llp' => 'limited-liability-partnership',
        'ngo_trustee' => 'incorporated-trustees-ngo',
        'trademark' => 'trademark',
        'reservation' => 'name-reservation',
        'tin_vat' => 'tin-vat',
        'branding' => 'branding',
        'virtual_address' => 'virtual-address',
        'digital_marketing' => 'digital-marketing',
    ];

    protected array $billingCycles = ['one_time', 'monthly', 'quarterly', 'annual'];

    /**
     * Display a listing of packages.
     */
    public function index(Request $request): Response
    {
        $packages = Package::query()
            ->with('services') // needed for the computed_services_total / savings accessors
            ->when($request->string('search')->toString(), function ($query, $search) {
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('reference', 'like', "%{$search}%");
                });
            })
            ->when($request->string('service_type')->toString(), function ($query, $type) {
                $query->where('service_type', $type);
            })
            ->when($request->string('billing_cycle')->toString(), function ($query, $cycle) {
                $query->where('billing_cycle', $cycle);
            })
            ->orderBy('sort_order')
            ->orderBy('name')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('admin/packages/Index', [
            'packages' => $packages,
            'filters' => $request->only(['search', 'service_type', 'billing_cycle']),
            'serviceTypes' => $this->serviceTypeOptions(),
            'billingCycles' => $this->billingCycles,
            'analytics' => $this->analytics(),
        ]);
    }

    /**
     * Service type filter/select options, labelled from the live
     * service_types table (falling back to the raw enum value if a
     * matching row hasn't been seeded yet, so nothing silently disappears
     * from the dropdown).
     *
     * @return array<int, array{value: string, label: string}>
     */
    protected function serviceTypeOptions(): array
    {
        $labels = ServiceType::whereIn('slug', array_values($this->serviceTypeSlugs))
            ->pluck('name', 'slug');

        return collect($this->serviceTypes)
            ->map(fn (string $value) => [
                'value' => $value,
                'label' => $labels[$this->serviceTypeSlugs[$value]] ?? $value,
            ])
            ->values()
            ->all();
    }

    /**
     * Summary stats shown above the packages table. Computed across the
     * whole table so pagination doesn't skew the numbers.
     */
    protected function analytics(): array
    {
        $packages = Package::with('services')->get();
        $total = $packages->count();
        $active = $packages->where('is_active', true)->count();

        $bestValue = $packages->sortByDesc('savings_percent')->first();

        return [
            'total' => $total,
            'active' => $active,
            'inactive' => $total - $active,
            'average_price' => $total ? round((float) $packages->avg('price'), 2) : 0,
            'total_savings_offered' => round((float) $packages->sum('savings_amount'), 2),
            'best_value' => $bestValue ? [
                'name' => $bestValue->name,
                'reference' => $bestValue->reference,
                'savings_percent' => $bestValue->savings_percent,
            ] : null,
        ];
    }

    /**
     * Display a single package with its full service breakdown.
     */
    public function show(Package $package): Response
    {
        $package->load(['services' => function ($query) {
            $query->orderByPivot('sort_order');
        }]);

        return Inertia::render('admin/packages/Show', [
            'package' => $package,
            'availableServices' => Service::where('is_active', true)
                ->with('serviceType')
                ->orderBy('name')
                ->get(['id', 'name', 'price', 'service_type_id']),
        ]);
    }

    /**
     * Store a newly created package.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validatePackage($request);

        $validated['slug'] = $this->uniqueSlug($validated['name']);
        $validated['reference'] = $this->nextReference();
        $validated['is_active'] = $request->boolean('is_active', true);
        $validated['is_featured'] = $request->boolean('is_featured', false);
        $validated['sort_order'] = $request->integer('sort_order', 0);

        Package::create($validated);

        return redirect()
            ->route('admin.packages.index')
            ->with('success', 'Package created successfully.');
    }

    /**
     * Update the specified package.
     */
    public function update(Request $request, Package $package): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'tagline' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'photo_url' => ['nullable', 'string', 'max:2048', 'url'],
            'price' => ['required', 'numeric', 'min:0'],
            'billing_cycle' => ['required', Rule::in($this->billingCycles)],
            'turnaround_estimate' => ['nullable', 'string', 'max:255'],
        ]);

        if ($validated['name'] !== $package->name) {
            $validated['slug'] = $this->uniqueSlug($validated['name'], $package->id);
        }

        $validated['is_active'] = $request->boolean('is_active', $package->is_active);
        $validated['is_featured'] = $request->boolean('is_featured', $package->is_featured);
        $validated['sort_order'] = $request->integer('sort_order', $package->sort_order);

        $package->update($validated);

        return redirect()
            ->route('admin.packages.index')
            ->with('success', 'Package updated successfully.');
    }

    /**
     * Soft-delete the specified package.
     */
    public function destroy(Package $package): RedirectResponse
    {
        $package->delete();

        return redirect()
            ->route('admin.packages.index')
            ->with('success', 'Package archived successfully.');
    }

    /**
     * Shared validation rules for store (includes service_type, which
     * can only be set on creation — update() intentionally excludes it).
     */
    protected function validatePackage(Request $request): array
    {
        return $request->validate([
            'service_type' => ['required', Rule::in($this->serviceTypes)],
            'name' => ['required', 'string', 'max:255'],
            'tagline' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'photo_url' => ['nullable', 'string', 'max:2048', 'url'],
            'price' => ['required', 'numeric', 'min:0'],
            'billing_cycle' => ['required', Rule::in($this->billingCycles)],
            'turnaround_estimate' => ['nullable', 'string', 'max:255'],
        ]);
    }

    /**
     * Generate a unique slug from the package name.
     */
    protected function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name);
        $slug = $base;
        $suffix = 1;

        while (
            Package::withTrashed()
                ->where('slug', $slug)
                ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $slug = "{$base}-" . ++$suffix;
        }

        return $slug;
    }

    /**
     * Generate the next PKG-### reference.
     */
    protected function nextReference(): string
    {
        $last = Package::withTrashed()
            ->orderByDesc('id')
            ->value('reference');

        $nextNumber = $last ? ((int) substr($last, 4)) + 1 : 1;

        return 'PKG-' . str_pad((string) $nextNumber, 3, '0', STR_PAD_LEFT);
    }
}