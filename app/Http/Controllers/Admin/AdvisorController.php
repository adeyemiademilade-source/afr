<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\CallBooking;
use App\Models\Department;
use App\Models\JobTitle;
use App\Models\User;
use App\Support\AdvisorCases;
use App\Support\AdvisorClients;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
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

        \App\Support\Attention::flag($advisors);

        return Inertia::render('admin/advisors/Index', [
            'advisors' => $advisors,
            // EVERY agent-role account (the role that powers an advisor
            // login), flagged with whether it already has an advisor record.
            // The Add advisor picker lists the unlinked ones as selectable
            // and shows the rest greyed out, so an account never just
            // silently goes missing from the list. withTrashed():
            // advisors.user_id is unique, so a soft-deleted advisor still
            // holds its account.
            'linkableUsers' => $this->agentAccounts(),
            // Picklists for the create/edit forms' title & department
            // selects — kept to active entries only, ordered the way
            // they were seeded/arranged (see JobTitleSeeder/DepartmentSeeder).
            'jobTitles' => JobTitle::where('is_active', true)->orderBy('sort_order')->pluck('name'),
            'departments' => Department::where('is_active', true)->orderBy('sort_order')->pluck('name'),
        ]);
    }

    /**
     * Full picture of a single advisor for admin: profile + onboarding
     * review, caseload, every case and standalone order they hold, the
     * clients they can reach, and the calls booked with them. Mirrors
     * VendorController::show() / ClientController::show(). Case rows come
     * from the same App\Support\AdvisorCases roll-up My Cases and the
     * advisor dashboard read, so the three never disagree — only the links
     * differ: here they open the ADMIN pages (admin.engagements.show /
     * admin.service-orders.show), not the advisor-only /admin/my-cases ones.
     */
    public function show(Advisor $advisor): Response
    {
        // avatar_path: Advisor::photo_url follows the account's avatar,
        // which is computed from it.
        $advisor->load(['user:id,name,email,avatar_path', 'verifiedBy:id,name']);

        $cases = AdvisorCases::rows($advisor)->map(fn (array $r) => [
            'key' => $r['key'],
            'kind' => $r['kind'],
            'reference' => $r['reference'],
            'client_name' => $r['client_name'],
            'service_name' => $r['service_name'],
            'status' => $r['status'],
            'sla_status' => $r['sla_status'],
            'documents_pending' => $r['documents_pending'],
            'created_at' => $r['created_at'],
            'url' => $r['kind'] === 'engagement'
                ? route('admin.engagements.show', $r['id'])
                : route('admin.service-orders.show', $r['id']),
        ])->values();

        // Everyone they may chat with (primary client, or one they hold work
        // for) — same rule as the Client Messages inbox.
        $clients = AdvisorClients::query($advisor)
            ->orderBy('name')
            ->get(['id', 'reference', 'name', 'email', 'kyc_status', 'advisor_id'])
            ->map(fn ($c) => [
                'id' => $c->id,
                'reference' => $c->reference,
                'name' => $c->name,
                'email' => $c->email,
                'kyc_status' => $c->kyc_status,
                'is_primary' => (int) $c->advisor_id === (int) $advisor->id,
                'url' => route('admin.clients.show', $c->id),
            ])->values();

        $calls = CallBooking::query()
            ->where('advisor_id', $advisor->id)
            ->orderByRaw('scheduled_at IS NULL')
            ->orderByDesc('scheduled_at')
            ->orderByDesc('id')
            ->limit(10)
            ->get(['id', 'reference', 'name', 'topic', 'status', 'scheduled_at']);

        $open = $cases->reject(fn (array $r) => in_array($r['status'], ['completed', 'cancelled'], true));

        return Inertia::render('admin/advisors/Show', [
            'advisor' => $advisor,
            'cases' => $cases,
            'clients' => $clients,
            'calls' => $calls,
            'stats' => [
                // The number max_cases is enforced against.
                'open_cases' => $advisor->openCaseCount(),
                'max_cases' => (int) $advisor->max_cases,
                'total_cases' => $cases->count(),
                'completed_cases' => $cases->where('status', 'completed')->count(),
                'clients' => $clients->count(),
                'documents_to_review' => (int) $cases->sum('documents_pending'),
                'sla_breached' => $open->where('sla_status', 'breached')->count(),
                'sla_at_risk' => $open->where('sla_status', 'at_risk')->count(),
                'calls_upcoming' => CallBooking::query()
                    ->where('advisor_id', $advisor->id)
                    ->where('status', CallBooking::STATUS_ASSIGNED)
                    ->count(),
            ],
        ]);
    }

    /**
     * @return \Illuminate\Support\Collection<int, array{id:int,name:string,email:string,has_advisor:bool}>
     */
    private function agentAccounts()
    {
        $linked = Advisor::withTrashed()->whereNotNull('user_id')->pluck('user_id')->flip();

        return User::where('role', UserRole::Agent->value)
            ->select('id', 'name', 'email')
            ->orderBy('name')
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'has_advisor' => $linked->has($u->id),
            ])
            ->values();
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
            // An existing account whose role was changed to 'agent' — the
            // normal path, same as linking a vendor to a vendor-role user.
            'user_id' => [
                'nullable',
                Rule::exists('users', 'id')->where('role', UserRole::Agent->value),
                Rule::unique('advisors', 'user_id'),
            ],
            // Only needed when inviting a brand-new login (no user_id). When
            // an existing account is linked its name/email already live on
            // that user, so the unique check must NOT run — the email is
            // (correctly) already taken by the very account being linked.
            'name' => ['required_without:user_id', 'nullable', 'string', 'max:255'],
            'email' => $request->filled('user_id')
                ? ['nullable', 'email']
                : ['required', 'email', 'unique:users,email'],
            'title' => ['required', 'string', 'max:255'],
            'department' => ['nullable', 'string', 'max:255'],
            'location' => ['nullable', 'string', 'max:255'],
            'max_cases' => ['required', 'integer', 'min:1'],
        ]);

        if (! empty($validated['user_id'])) {
            $user = User::findOrFail($validated['user_id']);

            // Pending until they complete the profile themselves — their
            // first sign-in lands on /admin/my-advisor-profile (see
            // AdvisorDashboardController). No password email: they already
            // have a working login.
            Advisor::create([
                'user_id' => $user->id,
                'title' => $validated['title'],
                'department' => $validated['department'] ?? null,
                'location' => $validated['location'] ?? null,
                'status' => 'active',
                'max_cases' => $validated['max_cases'],
                'verification_status' => 'pending',
            ]);

            return back()->with('status', "{$user->name} added as an advisor — they'll complete their profile the next time they sign in.");
        }

        // One transaction: if the Advisor row fails, the login is rolled back
        // too, so a retry with the same email doesn't hit "email already taken".
        $user = DB::transaction(function () use ($validated) {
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

            return $user;
        });

        // Outside the transaction on purpose: a mail failure (SMTP not
        // configured, etc.) must not undo or 500 an advisor that was created.
        try {
            Password::sendResetLink(['email' => $user->email]);
        } catch (\Throwable $e) {
            report($e);

            return back()->with('status', "Advisor created, but the password-setup email could not be sent to {$user->email}. Ask them to use \"Forgot password\" once mail is working.");
        }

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
        // Soft delete keeps the row (and its reference) but the credential
        // is personal data with no reason to outlive the advisor's access.
        if ($advisor->document_path) {
            Storage::disk('local')->delete($advisor->document_path);
            $advisor->document_path = null;
            $advisor->document_original_name = null;
            $advisor->save();
        }

        $advisor->delete();

        return back()->with('status', 'Advisor removed.');
    }

    /**
     * Streams the advisor's uploaded CV/certification back for review —
     * mirrors VendorController::document.
     */
    public function document(Advisor $advisor)
    {
        abort_unless($advisor->document_path, 404);

        return Storage::disk('local')->response(
            $advisor->document_path,
            $advisor->document_original_name
        );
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
