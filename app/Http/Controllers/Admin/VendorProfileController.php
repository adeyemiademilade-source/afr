<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ServiceType;
use App\Models\Vendor;
use App\Models\VendorCategory;
use App\Models\VendorDocument;
use App\Models\VendorType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Lets a vendor complete their OWN vendor record — business name,
 * contact details, address, phone, registration number, qualifications,
 * areas of expertise, supporting documents — instead of admin entering it
 * on their behalf via the full admin/vendors CRUD (which vendor no longer
 * has access to at all, see ModuleSeeder). It is also where a vendor sees
 * how far they are through onboarding (the step tracker) and where the
 * partnership agreement (VendorAgreementController) is offered.
 *
 * Saving a change to any of the fields verification actually depends on —
 * contact_name/email/phone/address, registration number, qualifications, or
 * a new supporting document — sends the vendor back to 'pending', so admin
 * reviews it again at /admin/vendors before the vendor can be assigned any
 * work (see JobAssignmentController::store's guard). Editing anything else
 * (name, category, expertise, coverage, bank details) doesn't touch
 * verification at all — an already-active, actively-working vendor shouldn't
 * drop out of the assignable pool over a label change.
 *
 * Two exceptions to that reset:
 *   - A SUSPENDED vendor stays suspended however they edit; only admin
 *     reinstates (otherwise a profile edit would be a way around suspension).
 *   - A vendor whose registration was sent back for changes (rejected) can
 *     resubmit without changing anything sensitive, via `resubmit`.
 *
 * Every vendor-role user is guaranteed to already have a linked Vendor
 * row by the time they can log in — VendorRegistrationController and
 * VendorController::createLogin both create the Vendor and the User
 * together — so $request->user()->vendor is never null in practice. The
 * abort_if guards below are defensive, matching the same pattern
 * VendorJobController already uses.
 *
 * Routes (routes/admin.php, role:vendor):
 *   GET  my-profile
 *   POST my-profile
 */
class VendorProfileController extends Controller
{
    /**
     * Fields whose accuracy verification is actually vouching for.
     * Editing any of these (or uploading a new document — checked
     * separately in update(), since it isn't a plain column compare)
     * re-opens review.
     */
    private const VERIFICATION_SENSITIVE_FIELDS = [
        'contact_name',
        'email',
        'phone',
        'address',
        'registration_number',
        'qualifications',
    ];

    public function edit(Request $request): Response
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor, 403, 'No vendor profile is linked to this account.');

        $vendor->load(['serviceTypes', 'documents']);
        $mapped = $vendor->serviceTypes->keyBy('id');

        return Inertia::render('admin/dashboards/vendor-profile', [
            'vendor' => [
                'name' => $vendor->name,
                'contact_name' => $vendor->contact_name,
                'email' => $vendor->email,
                'phone' => $vendor->phone,
                'address' => $vendor->address,
                'registration_number' => $vendor->registration_number,
                'service_coverage' => $vendor->service_coverage,
                'qualifications' => $vendor->qualifications,
                'category' => $vendor->category,
                'service_type' => $vendor->service_type,
                'bank_name' => $vendor->bank_name,
                'account_name' => $vendor->account_name,
                'account_number' => $vendor->account_number,
                'bank_details_updated_at' => $vendor->bank_details_updated_at,
                'document_original_name' => $vendor->document_original_name,
                'verification_status' => $vendor->verification_status,
                'verification_notes' => $vendor->verification_notes,
                'suspension_reason' => $vendor->suspension_reason,
                'profile_submitted_at' => $vendor->profile_submitted_at,
                'verified_at' => $vendor->verified_at,
            ],
            // The four workflow steps with done/current/todo — same
            // computation admin sees on the vendor page.
            'steps' => $vendor->onboardingSteps(),
            'agreement' => [
                // Open once screening has passed (or for vendors who were
                // approved before the agreement existed).
                'can_accept' => ! empty($vendor->screening_passed_at) || $vendor->verification_status === Vendor::STATUS_ACTIVE,
                'accepted_at' => $vendor->agreement_accepted_at,
                'outdated' => $vendor->agreementIsOutdated(),
            ],
            // Every active category with where this vendor stands on it.
            // The vendor can ask for more; only admin approves them.
            'serviceTypes' => ServiceType::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get()
                ->map(function (ServiceType $type) use ($mapped) {
                    $row = $mapped->get($type->id);

                    return [
                        'id' => $type->id,
                        'name' => $type->name,
                        'state' => $row ? ($row->pivot->approved_at ? 'approved' : 'requested') : null,
                    ];
                })
                ->values(),
            'documents' => $vendor->documents->map(fn (VendorDocument $d) => [
                'id' => $d->id,
                'name' => $d->original_filename,
                'uploaded_at' => $d->created_at,
            ])->values(),
            // Picklists for the category & service type selects — see
            // VendorCategorySeeder/VendorTypeSeeder.
            'vendorCategories' => VendorCategory::where('is_active', true)->orderBy('sort_order')->pluck('name'),
            'vendorTypes' => VendorType::where('is_active', true)->orderBy('sort_order')->pluck('name'),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor, 403, 'No vendor profile is linked to this account.');

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'contact_name' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:500'],
            'registration_number' => ['nullable', 'string', 'max:100'],
            'service_coverage' => ['nullable', 'string', 'max:255'],
            'qualifications' => ['nullable', 'string', 'max:3000'],
            'category' => ['nullable', 'string', 'max:255'],
            'service_type' => ['nullable', 'string', 'max:255'],
            // Areas of expertise (service categories). `expertise_edited`
            // tells us the picker was part of this submit, so that an empty
            // selection (which sends no array at all) still clears it.
            'expertise_edited' => ['nullable', 'boolean'],
            'service_type_ids' => ['nullable', 'array'],
            'service_type_ids.*' => ['integer', 'distinct', 'exists:service_types,id'],
            'resubmit' => ['nullable', 'boolean'],
            // Payout details. account_number stays a string (NUBANs can
            // lead with a zero) but is digits-only — a typo'd letter here
            // means money goes nowhere.
            'bank_name' => ['nullable', 'string', 'max:255'],
            'account_name' => ['nullable', 'string', 'max:255'],
            'account_number' => ['nullable', 'string', 'max:34', 'regex:/^[0-9]+$/'],
            'document' => ['nullable', 'file', 'max:10240', 'mimes:pdf,doc,docx,jpg,jpeg,png'],
        ]);

        // Compare BEFORE applying the new values — this is what decides
        // whether verification resets, so it has to run against what's
        // currently stored, not what we're about to write.
        $changedSensitiveField = collect(self::VERIFICATION_SENSITIVE_FIELDS)
            ->contains(fn ($field) => ($validated[$field] ?? null) !== $vendor->{$field});
        $changedDocument = $request->hasFile('document');
        $resubmitting = $vendor->verification_status === Vendor::STATUS_REJECTED && $request->boolean('resubmit');

        // Bank changes are stamped rather than sent back for review —
        // see the migration's comment on bank_details_updated_at for why
        // this deliberately doesn't reset verification_status.
        $changedBankDetails = collect(Vendor::BANK_FIELDS)
            ->contains(fn ($field) => ($validated[$field] ?? null) !== $vendor->{$field});

        if ($changedBankDetails) {
            $validated['bank_details_updated_at'] = now();
        }

        if ($changedDocument) {
            // Kept, not replaced: screening may need to look back at what
            // was submitted earlier, and admin sees every upload on the
            // vendor page. vendors.document_path points at the newest.
            $file = $request->file('document');
            $path = $file->store('vendor-documents', 'local');

            VendorDocument::create([
                'vendor_id' => $vendor->id,
                'file_path' => $path,
                'original_filename' => $file->getClientOriginalName(),
                'mime_type' => $file->getMimeType(),
                'size_bytes' => $file->getSize(),
            ]);

            $validated['document_path'] = $path;
            $validated['document_original_name'] = $file->getClientOriginalName();
        }

        $expertiseEdited = $request->boolean('expertise_edited');
        $requestedTypeIds = collect($validated['service_type_ids'] ?? [])->map(fn ($id) => (int) $id)->unique();
        unset($validated['document'], $validated['service_type_ids'], $validated['expertise_edited'], $validated['resubmit']);

        // Deliberately NOT vendor-editable here, even though they're
        // columns on the same row: is_active (admin-only enable/disable),
        // notes (admin's internal remarks about this vendor), payment_term
        // (a contract term admin sets, not the vendor unilaterally).
        // Bank details ARE vendor-editable — they're the vendor's own
        // account, and admin only needs to see them, not own them.

        $reopensReview = ($changedSensitiveField || $changedDocument || $resubmitting)
            && $vendor->verification_status !== Vendor::STATUS_SUSPENDED;

        if ($reopensReview) {
            $validated['verification_status'] = Vendor::STATUS_PENDING;
            $validated['verification_notes'] = null;
            $validated['profile_submitted_at'] = now();
            // Back to the start of screening; the agreement they already
            // accepted stands.
            $validated['under_review_at'] = null;
            $validated['screening_passed_at'] = null;
            $validated['screened_by'] = null;
            $validated['activated_at'] = null;
            $validated['verified_at'] = null;
            $validated['verified_by'] = null;
        }

        $vendor->update($validated);

        if ($expertiseEdited) {
            $this->syncRequestedExpertise($vendor, $requestedTypeIds);
        }

        return back()->with(
            'status',
            $reopensReview
                ? 'Profile saved and submitted for review.'
                : 'Profile saved.'
        );
    }

    /**
     * The vendor can ask for categories and withdraw requests they made, but
     * never touches one admin has already approved — those stay until admin
     * changes them (Admin\VendorOnboardingController::mapServices).
     */
    private function syncRequestedExpertise(Vendor $vendor, \Illuminate\Support\Collection $selected): void
    {
        $current = $vendor->serviceTypes()->get()->keyBy('id');

        $withdrawn = $current
            ->filter(fn ($type) => ! $type->pivot->approved_at)
            ->keys()
            ->diff($selected);

        $added = $selected->diff($current->keys());

        if ($withdrawn->isNotEmpty()) {
            $vendor->serviceTypes()->detach($withdrawn->all());
        }

        if ($added->isNotEmpty()) {
            $vendor->serviceTypes()->attach($added->all());
        }
    }
}
