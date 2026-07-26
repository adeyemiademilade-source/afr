<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Module;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ModulePermissionController extends Controller
{
    /**
     * The roles an admin is actually allowed to toggle per module. Admin
     * itself is deliberately excluded — it's always implicitly granted
     * (see Module::allowsRole()) and never rendered as a toggle, so there's
     * no path to accidentally locking every admin out at once. Client is
     * excluded too; it doesn't participate in this admin module system at
     * all — see routes/client.php.
     */
    private const TOGGLEABLE_ROLES = [UserRole::Staff, UserRole::Agent, UserRole::Vendor];

    /**
     * Display the module/role permission matrix.
     */
    public function index(): Response
    {
        return Inertia::render('admin/roles/Index', [
            'modules' => Module::query()->orderBy('label')->get(['id', 'key', 'label', 'description', 'roles']),
            'roles' => collect(self::TOGGLEABLE_ROLES)->map(fn (UserRole $role) => [
                'value' => $role->value,
                'label' => $role->label(),
            ]),
        ]);
    }

    /**
     * Update which roles can access a single module.
     */
    public function update(Request $request, Module $module): RedirectResponse
    {
        $toggleable = collect(self::TOGGLEABLE_ROLES)->map(fn (UserRole $role) => $role->value)->all();

        $validated = $request->validate([
            'roles' => ['array'],
            'roles.*' => ['string'],
        ]);

        // module.roles as sent from the frontend is read straight from the
        // stored column, which this same method force-includes 'admin'
        // into on every save (see below) — so every submission already
        // contains 'admin'. A strict `in:staff,agent,vendor` validation
        // rule on roles.* rejected the whole request the moment 'admin'
        // was present, which silently 422'd every toggle. Filter down to
        // only the actually-toggleable roles instead of rejecting the
        // request outright; admin is re-added below regardless of what
        // was submitted.
        $submitted = array_values(array_intersect($validated['roles'] ?? [], $toggleable));

        $roles = array_values(array_unique([
            UserRole::Admin->value,
            ...$submitted,
        ]));

        $module->update(['roles' => $roles]);

        return back();
    }
}