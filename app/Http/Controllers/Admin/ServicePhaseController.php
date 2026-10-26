<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ServicePhase;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Primary categories of the header "Services" dropdown (START / OPERATE /
 * GROW and any the admin adds). Managed from the Service Types screen, so it
 * sits behind the same `service-types` module permission.
 */
class ServicePhaseController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validated($request);

        ServicePhase::create([
            ...$validated,
            'slug' => $this->uniqueSlug($validated['name']),
            'is_active' => $validated['is_active'] ?? true,
            'sort_order' => $validated['sort_order'] ?? ((int) ServicePhase::max('sort_order') + 1),
        ]);

        return back();
    }

    public function update(Request $request, ServicePhase $servicePhase): RedirectResponse
    {
        // The slug is deliberately never changed on edit: the dropdown looks
        // up each phase's icon by slug (PHASE_ICONS), so renaming "START"
        // must not silently drop its icon.
        $servicePhase->update($this->validated($request, $servicePhase));

        return back();
    }

    public function destroy(ServicePhase $servicePhase): RedirectResponse
    {
        // service_groups cascade on delete and service_types null out, so
        // deleting a category in use would silently empty part of the nav.
        // Make the admin move things first (or just deactivate it).
        if ($servicePhase->serviceTypes()->withTrashed()->exists() || $servicePhase->serviceGroups()->exists()) {
            return back()->withErrors([
                'category' => 'This category still has service types or groups under it. Move them to another category, or mark it inactive instead.',
            ]);
        }

        $servicePhase->delete();

        return back();
    }

    private function validated(Request $request, ?ServicePhase $phase = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255', 'unique:service_phases,name'.($phase ? ','.$phase->id : '')],
            'tagline' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
            'accent' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'category';
        $slug = $base;
        $i = 2;

        while (ServicePhase::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }
}
