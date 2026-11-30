<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ServiceGroup;
use App\Models\ServicePhase;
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
            ->with('servicePhase:id,name,accent')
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
            'servicePhases' => ServicePhase::query()
                ->withCount(['serviceTypes', 'serviceGroups'])
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'name', 'slug', 'tagline', 'description', 'accent', 'is_active', 'sort_order']),
            // The headings inside each dropdown column. They are groups, not
            // types, so the types table above never showed them.
            'serviceGroups' => ServiceGroup::query()
                ->with('servicePhase:id,name,accent')
                ->withCount([
                    'services',
                    'services as active_services_count' => fn ($q) => $q->where('is_active', true),
                ])
                ->orderBy('service_phase_id')
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'service_phase_id', 'name', 'slug', 'description', 'is_active', 'sort_order']),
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
            'service_phase_id' => ['nullable', 'exists:service_phases,id'],
            // Lets the admin create the primary category on the spot from the
            // "Add service type" form instead of leaving to make it first.
            'new_phase_name' => ['nullable', 'string', 'max:255'],
            'intake_schema' => ['nullable', 'string', $this->validJsonRule()],
        ]);

        $validated['service_phase_id'] = $this->resolvePhaseId($validated);
        unset($validated['new_phase_name']);

        ServiceType::create([
            ...$validated,
            'slug' => Str::slug($validated['name']),
            'intake_schema' => $this->decodeIntakeSchema($validated['intake_schema'] ?? null),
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
            'service_phase_id' => ['nullable', 'exists:service_phases,id'],
            'new_phase_name' => ['nullable', 'string', 'max:255'],
            'intake_schema' => ['nullable', 'string', $this->validJsonRule()],
        ]);

        if (array_key_exists('service_phase_id', $validated) || ! empty($validated['new_phase_name'])) {
            $validated['service_phase_id'] = $this->resolvePhaseId($validated);
        }
        unset($validated['new_phase_name']);

        if (isset($validated['name'])) {
            $validated['slug'] = Str::slug($validated['name']);
        }

        if (array_key_exists('intake_schema', $validated)) {
            $validated['intake_schema'] = $this->decodeIntakeSchema($validated['intake_schema']);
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

    /**
     * Picks the primary category for a type: a typed-in new category name
     * wins (created on the fly, or reused if one with that name already
     * exists), otherwise the selected existing category, otherwise none.
     */
    private function resolvePhaseId(array $validated): ?int
    {
        $name = trim((string) ($validated['new_phase_name'] ?? ''));

        if ($name !== '') {
            $existing = ServicePhase::where('name', $name)->first();

            if ($existing) {
                return $existing->id;
            }

            $base = Str::slug($name) ?: 'category';
            $slug = $base;
            $i = 2;
            while (ServicePhase::where('slug', $slug)->exists()) {
                $slug = $base.'-'.$i++;
            }

            return ServicePhase::create([
                'name' => $name,
                'slug' => $slug,
                'is_active' => true,
                'sort_order' => (int) ServicePhase::max('sort_order') + 1,
            ])->id;
        }

        return $validated['service_phase_id'] ?? null;
    }

    /**
     * The admin form sends intake_schema as raw JSON text (a textarea,
     * not structured inputs — see the design doc). This only checks it
     * parses; it does not validate the {questions, required_documents}
     * shape itself, since the admin is trusted to write correct keys and
     * ServiceType::getIntakeQuestionsAttribute()/
     * getIntakeRequiredDocumentsAttribute() both fall back to [] if a key
     * is missing or misspelled — a malformed shape degrades gracefully
     * rather than breaking anything downstream.
     */
    private function validJsonRule(): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail) {
            if ($value === null || trim($value) === '') {
                return;
            }

            json_decode($value, true);

            if (json_last_error() !== JSON_ERROR_NONE) {
                $fail('The intake schema must be valid JSON.');
            }
        };
    }

    /**
     * Converts the validated raw JSON string into the array the
     * intake_schema cast expects. Assigning a raw string directly would
     * double-encode it (the array cast json_encodes whatever it's given
     * on save), so this must decode before it ever reaches the model.
     */
    private function decodeIntakeSchema(?string $raw): ?array
    {
        if ($raw === null || trim($raw) === '') {
            return null;
        }

        return json_decode($raw, true);
    }
}