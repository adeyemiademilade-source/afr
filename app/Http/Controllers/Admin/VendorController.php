<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class VendorController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/vendors/Index', [
            'vendors' => Vendor::with('user:id,name,email')->orderBy('name')->get(),
            // Users eligible to link: role 'vendor' AND not already linked
            // to a different vendor record (a user should only ever map
            // to one vendor profile). Includes the currently-linked user
            // for whichever vendor is being edited, via the whereDoesntHave
            // OR already-assigned-to-this-vendor logic on the frontend
            // instead — simplest to just send all unlinked vendor-role
            // users plus anyone already linked, and let the form show the
            // current value even if it's "in use" by the vendor being edited.
            'linkableUsers' => User::where('role', UserRole::Vendor->value)
                ->select('id', 'name', 'email')
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'user_id' => ['nullable', 'exists:users,id', Rule::unique('vendors', 'user_id')],
            'name' => ['required', 'string', 'max:255'],
            'contact_name' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:20'],
            'address' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:255'],
            'service_type' => ['nullable', 'string', 'max:255'],
            'payment_term' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
        ]);

        Vendor::create($validated);

        return back();
    }

    public function update(Request $request, Vendor $vendor)
    {
        $validated = $request->validate([
            // Ignore this vendor's own current user_id when checking
            // uniqueness — otherwise saving the form without changing the
            // link would fail validation against itself.
            'user_id' => ['nullable', 'exists:users,id', Rule::unique('vendors', 'user_id')->ignore($vendor->id)],
            'name' => ['required', 'string', 'max:255'],
            'contact_name' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:20'],
            'address' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:255'],
            'service_type' => ['nullable', 'string', 'max:255'],
            'payment_term' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $vendor->update($validated);

        return back();
    }

    public function destroy(Vendor $vendor)
    {
        $vendor->delete();

        return back();
    }

    /**
     * Provisions a brand-new vendor-role login for this vendor record and
     * links it immediately. Uses a random unusable password + Fortify's
     * existing password-reset email flow (already configured in
     * FortifyServiceProvider) so the vendor sets their own password,
     * rather than us generating/emailing one ourselves.
     */
    public function createLogin(Request $request, Vendor $vendor)
    {
        abort_if($vendor->user_id, 422, 'This vendor already has a linked account.');

        $validated = $request->validate([
            'email' => ['required', 'email', 'unique:users,email'],
            'name' => ['nullable', 'string', 'max:255'],
        ]);

        $user = User::create([
            'name' => $validated['name'] ?: ($vendor->contact_name ?: $vendor->name),
            'email' => $validated['email'],
            'password' => Str::random(32), // hashed via the model's cast; never used as-is
            'role' => UserRole::Vendor->value,
        ]);

        $vendor->update(['user_id' => $user->id]);

        Password::sendResetLink(['email' => $user->email]);

        return back()->with('status', "Login created — a password-setup email was sent to {$user->email}.");
    }
}