<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\JobTitle;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Lets an advisor complete their OWN profile — title, department,
 * location, bio, photo — after admin invites them (see
 * AdvisorController::store). Mirrors VendorProfileController: saving a
 * change to any of the fields verification actually depends on
 * (title/department/location/bio/photo or a new CV/certification) resets verification_status to
 * 'pending', so admin reviews it at /admin/advisors again. Editing
 * anything else doesn't touch verification.
 *
 * Every agent-role user invited via AdvisorController::store already has
 * a linked Advisor row (advisors.user_id is created together with the
 * User, never the other way around), so $request->user()->advisor is
 * never null in practice for an agent account created this way. The
 * abort_if guard below is defensive, matching the same pattern
 * VendorProfileController uses.
 *
 * Routes (routes/admin.php, role:agent):
 *   GET  my-advisor-profile
 *   POST my-advisor-profile
 */
class AdvisorProfileController extends Controller
{
    /**
     * Fields whose accuracy verification is actually vouching for.
     * Editing any of these (or uploading a new photo — checked
     * separately in update(), since it isn't a plain column compare)
     * re-opens review.
     */
    private const VERIFICATION_SENSITIVE_FIELDS = ['title', 'department', 'location', 'bio'];

    public function edit(Request $request): Response
    {
        $advisor = $request->user()->advisor;

        // An agent account admin hasn't added as an advisor yet (role was
        // changed to agent, but no Advisor row linked — see
        // AdvisorController::store). Show a "being set up" state instead of
        // a 403 so their first sign-in isn't a dead end; the form appears
        // as soon as admin links them.
        if (! $advisor) {
            return Inertia::render('admin/dashboards/advisor-profile', [
                'advisor' => null,
                'account' => [],
                'jobTitles' => [],
                'departments' => [],
            ]);
        }

        $jobTitles = JobTitle::where('is_active', true)->orderBy('sort_order')->pluck('name');

        return Inertia::render('admin/dashboards/advisor-profile', [
            // What the advisor's own account (Settings > Profile) already
            // knows — the page pre-fills blank fields from this and offers
            // a "Sync from account" button. Nothing is saved until they
            // press Save (which also decides whether review resets).
            'account' => $this->accountDefaults($request->user(), $jobTitles->all()),
            'advisor' => [
                'title' => $advisor->title,
                'department' => $advisor->department,
                'location' => $advisor->location,
                'bio' => $advisor->bio,
                'photo_url' => $advisor->photo_url,
                // True when photo_url is the account avatar (followed
                // automatically) — the page then shows it read-only.
                'photo_from_account' => $advisor->photoFollowsAccount(),
                'document_original_name' => $advisor->document_original_name,
                'verification_status' => $advisor->verification_status,
                'verification_notes' => $advisor->verification_notes,
                'profile_submitted_at' => $advisor->profile_submitted_at,
                'verified_at' => $advisor->verified_at,
            ],
            // Picklists for the title & department selects — see
            // JobTitleSeeder/DepartmentSeeder.
            'jobTitles' => $jobTitles,
            'departments' => Department::where('is_active', true)->orderBy('sort_order')->pluck('name'),
        ]);
    }

    /**
     * Advisor-profile values derivable from the linked User row. Only
     * non-empty values are returned, so a missing one never overwrites
     * anything on the page.
     *
     *   (photo follows users.avatar automatically — see Advisor::photoUrl())
     *   location  <- users.city, users.state (falls back to address)
     *   title     <- users.occupation    (only when it matches an active
     *                                     job title — title is a picklist)
     *
     * @param  array<int, string>  $jobTitles
     * @return array<string, string>
     */
    private function accountDefaults(\App\Models\User $user, array $jobTitles): array
    {
        $location = collect([$user->city, $user->state])->filter(fn ($v) => filled($v))->implode(', ');
        $title = collect($jobTitles)->first(
            fn ($t) => filled($user->occupation) && mb_strtolower(trim($t)) === mb_strtolower(trim($user->occupation))
        );

        return array_filter([
            'location' => $location !== '' ? $location : $user->address,
            'title' => $title,
        ], fn ($v) => filled($v));
    }

    public function update(Request $request): RedirectResponse
    {
        $advisor = $request->user()->advisor;

        abort_if(! $advisor, 403, 'No advisor profile is linked to this account.');

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'department' => ['nullable', 'string', 'max:255'],
            'location' => ['nullable', 'string', 'max:255'],
            'bio' => ['nullable', 'string', 'max:2000'],
            // A plain URL field for now — no file upload endpoint exists
            // for advisor photos yet, matching how photo_url already
            // reads elsewhere in the codebase.
            'photo_url' => ['nullable', 'string', 'max:2048'],
            // CV / professional certification — same rules as the vendor's.
            'document' => ['nullable', 'file', 'max:10240', 'mimes:pdf,doc,docx,jpg,jpeg,png'],
        ]);

        // Compare BEFORE applying the new values — this is what decides
        // whether verification resets, so it has to run against what's
        // currently stored, not what we're about to write.
        $changedSensitiveField = collect(self::VERIFICATION_SENSITIVE_FIELDS)
            ->contains(fn ($field) => ($validated[$field] ?? null) !== $advisor->{$field});

        // With an account avatar the photo is followed automatically (see
        // Advisor::photoUrl()), so the submitted URL is ignored and an
        // avatar change never re-opens review. Without one, compare
        // against the STORED column, not the accessor.
        if ($advisor->photoFollowsAccount()) {
            unset($validated['photo_url']);
            $changedPhoto = false;
        } else {
            $changedPhoto = ($validated['photo_url'] ?? null) !== $advisor->getRawOriginal('photo_url');
        }

        $changedDocument = $request->hasFile('document');

        if ($changedDocument) {
            if ($advisor->document_path) {
                Storage::disk('local')->delete($advisor->document_path);
            }
            $validated['document_path'] = $request->file('document')->store('advisor-documents', 'local');
            $validated['document_original_name'] = $request->file('document')->getClientOriginalName();
        }
        unset($validated['document']);

        if ($changedSensitiveField || $changedPhoto || $changedDocument) {
            $validated['verification_status'] = 'pending';
            $validated['verification_notes'] = null;
            $validated['profile_submitted_at'] = now();
            $validated['verified_at'] = null;
            $validated['verified_by'] = null;
        }

        $advisor->update($validated);

        return back()->with(
            'status',
            $changedSensitiveField || $changedPhoto || $changedDocument
                ? 'Profile saved and submitted for review.'
                : 'Profile saved.'
        );
    }
}
