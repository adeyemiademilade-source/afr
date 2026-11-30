<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Service;
use App\Models\ServiceGroup;
use App\Models\ServiceOrder;
use App\Models\ServiceType;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class ServiceController extends Controller
{
    public function index(Request $request): Response
    {
        $services = Service::query()
            // The group -> phase is what the header Services dropdown lists a
            // service under, so the admin list shows (and edits) the same thing.
            ->with(['serviceType.servicePhase', 'serviceGroup.servicePhase'])
            // Live search across the WHOLE table (not just the current page):
            // every word must match somewhere in the name, reference,
            // description, service type or dropdown group.
            ->when(trim($request->string('search')->toString()) !== '', function ($query) use ($request) {
                $terms = preg_split('/\s+/', trim($request->string('search')->toString()), -1, PREG_SPLIT_NO_EMPTY);

                foreach ($terms as $term) {
                    $like = '%'.addcslashes($term, '\\%_').'%';

                    $query->where(function ($q) use ($like) {
                        $q->where('name', 'like', $like)
                            ->orWhere('reference', 'like', $like)
                            ->orWhere('description', 'like', $like)
                            ->orWhereHas('serviceType', fn ($t) => $t->where('name', 'like', $like))
                            ->orWhereHas('serviceGroup', fn ($g) => $g->where('name', 'like', $like));
                    });
                }
            })
            ->when($request->filled('service_type_id'), fn ($q) => $q->where('service_type_id', $request->integer('service_type_id')))
            ->when($request->filled('service_group_id'), function ($q) use ($request) {
                // "none" = services with no nav group (not filed in the dropdown's tree).
                $request->string('service_group_id')->toString() === 'none'
                    ? $q->whereNull('service_group_id')
                    : $q->where('service_group_id', $request->integer('service_group_id'));
            })
            ->when($request->boolean('with_trashed'), fn ($q) => $q->withTrashed())
            ->orderBy('sort_order')
            ->orderBy('name')
            ->paginate($request->integer('per_page', 25))
            ->withQueryString();

        return Inertia::render('admin/services/Index', [
            'services' => $services,
            // Closures: a live-search partial reload (`only: services, filters`)
            // then skips these instead of recomputing them on every keystroke.
            // servicePhase = the primary category, so the "Services dropdown
            // group" select can list each type under it (see GroupOptions).
            'serviceTypes' => fn () => ServiceType::where('is_active', true)
                ->with('servicePhase:id,name,is_active')
                ->orderBy('name')
                ->get(['id', 'name', 'intake_schema', 'service_phase_id']),
            'serviceGroups' => fn () => $this->groupOptions(),
            'filters' => $request->only(['search', 'service_type_id', 'service_group_id', 'with_trashed']),
            'analytics' => fn () => $this->analytics(),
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

    /**
     * Every nav group, ordered like the dropdown (phase, then group), for the
     * "Services dropdown group" select. Inactive groups/phases are included
     * (flagged) so a service already filed there stays selectable.
     */
    protected function groupOptions(): array
    {
        return ServiceGroup::query()
            ->with('servicePhase:id,name,sort_order,is_active')
            ->get()
            ->sortBy(fn (ServiceGroup $g) => [$g->servicePhase?->sort_order ?? 9999, $g->sort_order])
            ->values()
            ->map(fn (ServiceGroup $g) => [
                'id' => $g->id,
                'name' => $g->name,
                'phase' => $g->servicePhase?->name,
                'is_active' => (bool) $g->is_active && (bool) ($g->servicePhase?->is_active ?? false),
            ])
            ->all();
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'service_type_id' => ['nullable', 'exists:service_types,id'],
            // The nav group (START/OPERATE/GROW -> group) the header Services
            // dropdown lists this service under. Blank = not in that tree.
            'service_group_id' => ['nullable', 'exists:service_groups,id'],
            'group_sort_order' => ['nullable', 'integer', 'min:0'],
            'name' => ['required', 'string', 'max:255', $this->uniqueSlugRule()],
            // Stored as a lucide-react icon name (e.g. "Palette") — not
            // validated against the actual icon library here, same
            // "trust the input, degrade gracefully" stance as
            // ServiceType.intake_schema; the frontend's resolveIcon()
            // falls back to a generic icon for any name that doesn't
            // match a real export.
            'icon' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            // Longer-form copy for the public service-detail page's
            // "About this service" section — see the migration that
            // added this column for why it's separate from the short
            // `description` used in cards/nav/hero.
            'detailed_description' => ['nullable', 'string'],
            // Raw-JSON-textarea, {"benefits": [...], "faqs": [...]} —
            // same "only validate that it parses" convention as
            // intake_schema/search_override below, for the service-
            // detail page's benefits grid / FAQ accordion sections. See
            // the migration that added this column and Service::
            // getPageBenefitsAttribute()/getPageFaqsAttribute() for the
            // "missing or malformed degrades to an empty list" fallback.
            'page_extras' => ['nullable', 'string', $this->validJsonRule()],
            // Nullable: some services (e.g. anything scoped after an
            // on-site or document assessment) can't be priced up front.
            // A null price means "determined per job" — see
            // Service::hasFixedPrice() and the client/admin messaging
            // that reads it.
            'price' => ['nullable', 'numeric', 'min:0'],
            // Per-service intake question/document override — same raw-
            // JSON-textarea shape and validation as ServiceTypeController
            // (see its validJsonRule() doc comment for why this only
            // checks it parses, not the {questions, required_documents}
            // shape itself). Blank/omitted means "inherit this service's
            // ServiceType schema unchanged" — see Service::
            // getIntakeQuestionsAttribute()/getIntakeRequiredDocumentsAttribute().
            'intake_schema' => ['nullable', 'string', $this->validJsonRule()],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        // Appended to the end of its group unless the admin gave a position.
        if (! empty($validated['service_group_id']) && ! isset($validated['group_sort_order'])) {
            $validated['group_sort_order'] = (int) Service::withTrashed()
                ->where('service_group_id', $validated['service_group_id'])
                ->max('group_sort_order') + 1;
        }

        Service::create([
            ...$validated,
            'reference' => $this->nextReference(),
            'slug' => Str::slug($validated['name']),
            'intake_schema' => $this->decodeIntakeSchema($validated['intake_schema'] ?? null),
            'page_extras' => $this->decodeJsonField($validated['page_extras'] ?? null),
        ]);

        return back();
    }

    public function update(Request $request, Service $service): RedirectResponse
    {
        $validated = $request->validate([
            'service_type_id' => ['nullable', 'exists:service_types,id'],
            'service_group_id' => ['nullable', 'exists:service_groups,id'],
            'group_sort_order' => ['nullable', 'integer', 'min:0'],
            'name' => ['sometimes', 'required', 'string', 'max:255', $this->uniqueSlugRule($service)],
            'icon' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'detailed_description' => ['nullable', 'string'],
            'page_extras' => ['nullable', 'string', $this->validJsonRule()],
            'price' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'intake_schema' => ['nullable', 'string', $this->validJsonRule()],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        // Only re-derive the slug when the name really changed, so saving
        // other fields never touches a slug that links/intake forms rely on.
        if (isset($validated['name']) && $validated['name'] !== $service->name) {
            $validated['slug'] = Str::slug($validated['name']);
        }

        // Moving to a different group without a position: go to its end.
        if (! empty($validated['service_group_id'])
            && (int) $validated['service_group_id'] !== (int) $service->service_group_id
            && ! isset($validated['group_sort_order'])) {
            $validated['group_sort_order'] = (int) Service::withTrashed()
                ->where('service_group_id', $validated['service_group_id'])
                ->max('group_sort_order') + 1;
        }

        if (array_key_exists('intake_schema', $validated)) {
            $validated['intake_schema'] = $this->decodeIntakeSchema($validated['intake_schema']);
        }

        if (array_key_exists('page_extras', $validated)) {
            $validated['page_extras'] = $this->decodeJsonField($validated['page_extras']);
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

    /**
     * Permanently delete an ARCHIVED service (the Archive action only
     * soft-deletes). Refused while any order was ever placed for it —
     * service_orders.service_id is a restrict FK and order history must
     * keep pointing at a real service — so those stay archived instead.
     * Package links (package_service) are removed with it; quote
     * snapshots are plain JSON and are unaffected.
     */
    public function forceDelete(int $service): RedirectResponse
    {
        $service = Service::withTrashed()->findOrFail($service);

        if (! $service->trashed()) {
            return back()->with('error', 'Archive this service first, then delete it permanently.');
        }

        if (ServiceOrder::withTrashed()->where('service_id', $service->id)->exists()) {
            return back()->with('error', "{$service->name} has client orders, so it can't be deleted permanently. Leave it archived to keep the order history intact.");
        }

        try {
            DB::transaction(function () use ($service) {
                $service->packages()->detach();
                $service->forceDelete();
            });
        } catch (QueryException $e) {
            report($e);

            return back()->with('error', "{$service->name} is still used elsewhere and can't be deleted permanently.");
        }

        return back()->with('status', 'Service deleted permanently.');
    }

    public function toggleActive(Service $service): RedirectResponse
    {
        $service->update(['is_active' => ! $service->is_active]);

        return back();
    }

    /**
     * The name becomes the slug, and services.slug is unique across ALL rows
     * including soft-deleted ones, so a name whose slug is already taken
     * (even by a deleted service) must fail validation instead of hitting
     * the database constraint.
     */
    private function uniqueSlugRule(?Service $ignore = null): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail) use ($ignore) {
            $slug = Str::slug((string) $value);

            $taken = Service::withTrashed()
                ->where('slug', $slug)
                ->when($ignore, fn ($q) => $q->where('id', '!=', $ignore->id))
                ->first();

            if ($taken) {
                $fail($taken->trashed()
                    ? 'A deleted service already uses this name. Restore it or choose a different name.'
                    : 'Another service already uses this name.');
            }
        };
    }

    /**
     * Next free SVC-### reference. Starts from the highest id + 1, but skips
     * any reference already taken (including soft-deleted rows) — services
     * created by migrations/imports can hold references that no longer line
     * up with their ids, which made services.reference collide on insert.
     */
    private function nextReference(): string
    {
        $next = (int) (Service::withTrashed()->max('id') ?? 0) + 1;

        do {
            $reference = sprintf('SVC-%03d', $next++);
        } while (Service::withTrashed()->where('reference', $reference)->exists());

        return $reference;
    }

    /**
     * Same contract as ServiceTypeController::validJsonRule() — only
     * checks the admin's raw JSON textarea parses, not the
     * {questions, required_documents} shape itself. Service::
     * getIntakeQuestionsAttribute()/getIntakeRequiredDocumentsAttribute()
     * both fall back to [] if a key is missing or misspelled, so a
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
                $fail('The ' . str_replace('_', ' ', $attribute) . ' must be valid JSON.');
            }
        };
    }

    /**
     * Same contract as ServiceTypeController::decodeIntakeSchema() —
     * converts the validated raw JSON string into the array the
     * intake_schema cast expects, or null (meaning "inherit this
     * service's ServiceType schema unchanged") for a blank textarea.
     * Assigning the raw string directly would double-encode it (the
     * array cast json_encodes whatever it's given on save).
     */
    private function decodeIntakeSchema(?string $raw): ?array
    {
        if ($raw === null || trim($raw) === '') {
            return null;
        }

        return json_decode($raw, true);
    }

    /**
     * Same contract as decodeIntakeSchema() above, generalised for any
     * other raw-JSON-textarea column on this table (currently just
     * page_extras) — a blank textarea means "no extras", not "extras
     * explicitly set to null" vs "unset" distinction like intake_schema
     * has, since page_extras has no inherit-from-elsewhere fallback to
     * preserve.
     */
    private function decodeJsonField(?string $raw): ?array
    {
        if ($raw === null || trim($raw) === '') {
            return null;
        }

        return json_decode($raw, true);
    }
}