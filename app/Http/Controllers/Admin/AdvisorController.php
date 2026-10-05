<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\Department;
use App\Models\JobTitle;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Advisor onboarding mirrors Vendor's: admin invites an advisor with the
 * essentials (name/email/title/department), the advisor completes the
 * rest of their own profile (location/bio/photo — see the new
 * AdvisorProfileController at /admin/my-advisor-profile) and admin
 * reviews/verifies it here before the advisor is treated as fully
 * onboarded. title/department are picked from the JobTitle/Department
 * picklists (see JobTitleSeeder/DepartmentSeeder) instead of free text,
 * the same way vendors.category/service_type now draw from
 * VendorCategory/VendorType — see VendorController.
 */
class AdvisorController extends Controller
{
    public function index(): Response
    {
        $advisors = Advisor::query()
            ->with(['user:id,name,email', 'verifiedBy:id,name'])
            ->withCount(['activeEngagements', 'openStandaloneOrders'])
            ->latest()
            ->get()
            // Caseload = open cases + open standalone orders, the same number
            // max_cases is enforced against (Advisor::openCaseCount()).
            ->each(fn (Advisor $a) => $a->setAttribute(
                'open_cases_count',
                (int) $a->active_engagements_count + (int) $a->open_standalone_orders_count
            ));

        return Inertia::render('admin/advisors/Index', [
            'advisors' => $advisors,
            // Picklists for the create/edit forms' title & department
            // selects — kept to active entries only, ordered the way
            // they were seeded/arranged (see JobTitleSeeder/DepartmentSeeder).
            'jobTitles' => JobTitle::where('is_active', true)->orderBy('sort_order')->pluck('name'),
            'departments' => Department::where('is_active', true)->orderBy('sort_order')->pluck('name'),
        ]);
    }

    /**
     * Invites a new advisor: creates their login and a pending Advisor
     * record. No password is set here — Password::sendResetLink lets
     * them choose their own, same as VendorController::createLogin.
     * Everything beyond title/department/location is filled in by the
     * advisor themselves afterwards (bio, photo) and reviewed by admin
     * (see verify()/reject() below) before the advisor is fully
     * onboarded — mirrors Vendor's profile_submitted_at/verification_status
     * flow.
     */
    public function store(Request $request): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'unique:users,email'],
            'title' => ['required', 'string', 'max:255'],
            'department' => ['nullable', 'string', 'max:255'],
            'location' => ['nullable', 'string', 'max:255'],
            'max_cases' => ['required', 'integer', 'min:1'],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'role' => 'agent',
            'password' => Hash::make(Str::random(32)), // advisor sets their own via password-reset invite
        ]);

        Advisor::create([
            'user_id' => $user->id,
            'title' => $validated['title'],
            'department' => $validated['department'] ?? null,
            'location' => $validated['location'] ?? null,
            'status' => 'active',
            'max_cases' => $validated['max_cases'],
            'verification_status' => 'pending',
        ]);

        Password::sendResetLink(['email' => $user->email]);

        return back()->with('status', "Advisor invited — a password-setup email was sent to {$user->email}.");
    }

    public function update(Request $request, Advisor $advisor): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:255'],
            'department' => ['sometimes', 'nullable', 'string', 'max:255'],
            'location' => ['sometimes', 'nullable', 'string', 'max:255'],
            'status' => ['sometimes', 'in:active,inactive,suspended'],
            'max_cases' => ['sometimes', 'integer', 'min:1'],
        ]);

        $advisor->update($validated);

        return back()->with('status', 'Advisor updated.');
    }

    public function destroy(Advisor $advisor): \Illuminate\Http\RedirectResponse
    {
        $advisor->delete();

        return back()->with('status', 'Advisor removed.');
    }

    /**
     * Approves the advisor's currently-submitted profile — clears any
     * prior rejection note and records who/when. Mirrors
     * VendorController::verify().
     */
    public function verify(Advisor $advisor): \Illuminate\Http\RedirectResponse
    {
        $advisor->update([
            'verification_status' => 'verified',
            'verification_notes' => null,
            'verified_at' => now(),
            'verified_by' => auth()->id(),
        ]);

        return back()->with('status', "{$advisor->title} advisor verified.");
    }

    /**
     * Sends the profile back to the advisor with feedback on what to
     * fix — shown on their own /admin/my-advisor-profile page. Mirrors
     * VendorController::reject().
     */
    public function reject(Request $request, Advisor $advisor): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'verification_notes' => ['required', 'string', 'max:2000'],
        ]);

        $advisor->update([
            'verification_status' => 'rejected',
            'verification_notes' => $validated['verification_notes'],
            'verified_at' => null,
            'verified_by' => null,
        ]);

        return back()->with('status', "Advisor's profile sent back for changes.");
    }
}
