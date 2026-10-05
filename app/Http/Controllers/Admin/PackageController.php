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
     * from the dropdown). Reads Package::SERVICE_TYPE_SLUGS rather than
     * its own copy — that's also what Package::intake_questions/
     * intake_required_documents resolve through now, so the enum-value ->
     * slug mapping can't drift between "what label does the filter show"
     * and "which ServiceType's intake schema does this package inherit".
     *
     * @return array<int, array{value: string, label: string}>
     */
    protected function serviceTypeOptions(): array
    {
        $labels = ServiceType::whereIn('slug', array_values(Package::SERVICE_TYPE_SLUGS))
            ->pluck('name', 'slug');

        return collect(array_keys(Package::SERVICE_TYPE_SLUGS))
            ->map(fn (string $value) => [
                'value' => $value,
                'label' => $labels[Package::SERVICE_TYPE_SLUGS[$value]] ?? $value,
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
        $validated['page_extras'] = $this->decodeJsonField($validated['page_extras'] ?? null);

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
            'page_extras' => ['nullable', 'string', $this->validJsonRule()],
        ]);

        if ($validated['name'] !== $package->name) {
            $validated['slug'] = $this->uniqueSlug($validated['name'], $package->id);
        }

        $validated['is_active'] = $request->boolean('is_active', $package->is_active);
        $validated['is_featured'] = $request->boolean('is_featured', $package->is_featured);
        $validated['sort_order'] = $request->integer('sort_order', $package->sort_order);

        if (array_key_exists('page_extras', $validated)) {
            $validated['page_extras'] = $this->decodeJsonField($validated['page_extras']);
        }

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
            'service_type' => ['required', Rule::in(array_keys(Package::SERVICE_TYPE_SLUGS))],
            'name' => ['required', 'string', 'max:255'],
            'tagline' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'photo_url' => ['nullable', 'string', 'max:2048', 'url'],
            'price' => ['required', 'numeric', 'min:0'],
            'billing_cycle' => ['required', Rule::in($this->billingCycles)],
            'turnaround_estimate' => ['nullable', 'string', 'max:255'],
            // Raw-JSON-textarea, {"benefits": [...], "faqs": [...]} — same
            // "only validate that it parses" convention as Admin\
            // ServiceController::validJsonRule(), for the public package-
            // detail page's benefits grid / FAQ accordion sections.
            'page_extras' => ['nullable', 'string', $this->validJsonRule()],
        ]);
    }

    /**
     * Same contract as Admin\ServiceController::validJsonRule() — only
     * checks the admin's raw JSON textarea parses, not the
     * {benefits, faqs} shape itself. package-detail.tsx falls back to an
     * empty list for either key if missing or malformed, so a
     * malformed shape degrades gracefully rather than breaking anything
     * downstream.
     */
    private function validJsonRule(): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail) {
            if ($value === null || trim($value) === '') {
                return;
            }

            json_decode($value, true);

            if (json_last_error() !== JSON_ERROR_NONE) {
                $fail('The page extras must be valid JSON.');
            }
        };
    }

    /**
     * Converts the validated raw JSON string into the array the
     * page_extras cast expects, or null for a blank textarea. Assigning
     * the raw string directly would double-encode it (the array cast
     * json_encodes whatever it's given on save).
     */
    private function decodeJsonField(?string $raw): ?array
    {
        if ($raw === null || trim($raw) === '') {
            return null;
        }

        return json_decode($raw, true);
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