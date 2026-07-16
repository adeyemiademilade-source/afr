<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    /**
     * Roles available in the system. Adjust to match your actual role set.
     */
    private const ROLES = ['admin', 'staff', 'advisor', 'customer'];

    public function index(): Response
    {
        return Inertia::render('admin/users/Index', [
            'users' => User::select('id', 'name', 'email', 'role', 'email_verified_at', 'created_at')
                ->latest()
                ->get(),
        ]);
    }

    public function show(User $user): Response
    {
        return Inertia::render('admin/users/Show', [
            'user' => $user->only(['id', 'name', 'email', 'role', 'email_verified_at', 'created_at', 'updated_at']),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', 'string', Rule::in(self::ROLES)],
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
            'role' => ['required', 'string', Rule::in(self::ROLES)],
            'password' => ['nullable', 'string', 'min:8'],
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
            'role' => ['required', 'string', Rule::in(self::ROLES)],
        ]);

        $user->update(['role' => $validated['role']]);

        return back();
    }
}
