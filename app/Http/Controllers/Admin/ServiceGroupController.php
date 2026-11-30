<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ServiceGroup;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * The headings inside each column of the header "Services" dropdown
 * (e.g. "Company Formation" under START). They are service groups, NOT service
 * types, and used to have no admin screen at all — so a heading could be on the
 * website with nothing in the admin to see, rename, hide or reorder it.
 * Managed from the Service Types screen, behind the same `service-types`
 * module permission. Services are put into a group from Admin > Services.
 */
class ServiceGroupController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validated($request);

        ServiceGroup::create([
            ...$validated,
            'slug' => $this->uniqueSlug($validated['name']),
            'is_active' => $validated['is_active'] ?? true,
            'sort_order' => $validated['sort_order']
                ?? ((int) ServiceGroup::where('service_phase_id', $validated['service_phase_id'])->max('sort_order') + 1),
        ]);

        return back();
    }

    public function update(Request $request, ServiceGroup $serviceGroup): RedirectResponse
    {
        // The slug is deliberately never changed on edit: the dropdown looks up
        // each group's icon by slug (GROUP_ICONS), so renaming a group must not
        // silently drop its icon.
        $serviceGroup->update($this->validated($request, $serviceGroup));

        return back();
    }

    public function destroy(ServiceGroup $serviceGroup): RedirectResponse
    {
        // Deleting a group would null the group on its services, and a service
        // with no group drops out of the dropdown. Make the admin move them
        // first (Admin > Services), or simply switch the group off.
        if ($serviceGroup->services()->exists()) {
            return back()->withErrors([
                'group' => 'This group still has services in it. Move them to another group (Admin > Services), or mark the group inactive instead.',
            ]);
        }

        $serviceGroup->delete();

        return back();
    }

    private function validated(Request $request, ?ServiceGroup $group = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255', 'unique:service_groups,name'.($group ? ','.$group->id : '')],
            'service_phase_id' => ['required', 'integer', 'exists:service_phases,id'],
            'description' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'group';
        $slug = $base;
        $i = 2;

        while (ServiceGroup::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }
}
