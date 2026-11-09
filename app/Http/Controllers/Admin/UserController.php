<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    /**
     * Same { value, label } shape ModulePermissionController already
     * sends for its roles page — kept consistent so a shared frontend
     * role-picker component could serve both, if useful.
     */
    private function roleOptions()
    {
        return collect(UserRole::cases())->map(fn (UserRole $role) => [
            'value' => $role->value,
            'label' => $role->label(),
        ]);
    }

    public function index(): Response
    {
        return Inertia::render('admin/users/Index', [
            'users' => User::select('id', 'name', 'email', 'role', 'email_verified_at', 'disabled_at', 'created_at')
                ->latest()
                ->get(),
            'roles' => $this->roleOptions(),
        ]);
    }

    public function show(User $user): Response
    {
        return Inertia::render('admin/users/Show', [
            'user' => $user->only(['id', 'name', 'email', 'role', 'email_verified_at', 'disabled_at', 'created_at', 'updated_at']),
            'roles' => $this->roleOptions(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', Password::defaults()],
            'role' => ['required', Rule::enum(UserRole::class)],
        ]);

        User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role' => $validated['role'],
        ]);

        return back();
    }

    public function update(Request $request, User $user)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'role' => ['required', Rule::enum(UserRole::class)],
            'password' => ['nullable', 'string', Password::defaults()],
        ]);

        $user->update([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'role' => $validated['role'],
            ...(! empty($validated['password']) ? ['password' => Hash::make($validated['password'])] : []),
        ]);

        return back();
    }

    public function destroy(User $user)
    {
        // Guard against an admin deleting their own account by accident.
        abort_if($user->id === auth()->id(), 403, "You can't delete your own account.");

        $user->delete();

        return back();
    }

    /**
     * Lightweight role-only update, used by the role-assignment control on
     * the single-user Show page (kept separate from update() so the page
     * doesn't need to resend name/email just to change a role).
     */
    public function updateRole(Request $request, User $user)
    {
        $validated = $request->validate([
            'role' => ['required', Rule::enum(UserRole::class)],
        ]);

        // Guard against an admin locking themselves out of the admin
        // panel by demoting their own account away from 'admin' — same
        // spirit as the self-delete guard in destroy() above.
        abort_if(
            $user->id === auth()->id() && $validated['role'] !== UserRole::Admin->value,
            403,
            "You can't change your own role away from admin."
        );

        $user->update(['role' => $validated['role']]);

        return back();
    }

    /**
     * Manually flip a user's email verification flag. Lets an admin mark
     * someone verified (e.g. confirmed identity out-of-band) or revoke a
     * verification, without touching name/email/role.
     */
    public function toggleVerification(User $user)
    {
        // Deliberately not $user->update([...]) — email_verified_at isn't
        // in User's #[Fillable] list on purpose (it shouldn't be settable
        // via any request-validated array), so mass assignment would
        // silently no-op here. Direct attribute + save() bypasses that.
        $user->email_verified_at = $user->email_verified_at ? null : now();
        $user->save();

        return back();
    }

    /**
     * Enable/disable a user's account. Disabling doesn't delete anything —
     * it just blocks future logins (enforced in FortifyServiceProvider's
     * authenticateUsing callback) until an admin re-enables it.
     */
    public function toggleStatus(User $user)
    {
        // Same spirit as the self-delete and self-demote guards above:
        // an admin shouldn't be able to lock themselves out.
        abort_if($user->id === auth()->id(), 403, "You can't disable your own account.");

        // Same reasoning as toggleVerification above: disabled_at isn't
        // fillable on purpose, so update() would silently no-op.
        $user->disabled_at = $user->disabled_at ? null : now();
        $user->save();

        return back();
    }
}