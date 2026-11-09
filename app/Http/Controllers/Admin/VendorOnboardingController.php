<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Concerns\ServesStoredFiles;
use App\Http\Controllers\Controller;
use App\Models\Vendor;
use App\Models\VendorDocument;
use App\Notifications\VendorScreeningApprovedNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Admin's side of the vendor onboarding workflow (Vendor_Onboarding_Workflow.docx).
 *
 *   Step 1  Registration            VendorRegistrationController (public)
 *   Step 2  Verification/screening  startReview(), approveScreening()  — here
 *           (or VendorController::reject() to send it back for changes)
 *   Step 3  Partnership agreement   VendorAgreementController (vendor accepts)
 *   Step 4  Mapping + activation    mapServices(), activate()          — here
 *   Step 5  Allocation              JobAssignmentController::store() + the
 *                                   vendor's accept/decline in VendorJobController
 *   Any time after: suspend() / reinstate()
 *
 * Status moves are plain update()s to vendors.verification_status so
 * VendorObserver notifies the vendor on every one. Every endpoint checks the
 * vendor is in the state it expects — the buttons on admin/vendors/Show.tsx
 * only show what's valid, but the server never relies on that.
 *
 * Routes (routes/admin.php, module:vendors):
 *   PATCH vendors/{vendor}/start-review
 *   PATCH vendors/{vendor}/approve-screening
 *   PUT   vendors/{vendor}/services
 *   PATCH vendors/{vendor}/activate
 *   PATCH vendors/{vendor}/suspend
 *   PATCH vendors/{vendor}/reinstate
 *   GET   vendors/{vendor}/documents/{document}
 */
class VendorOnboardingController extends Controller
{
    use ServesStoredFiles;

    /** pending -> under_review: DASformation has picked the registration up. */
    public function startReview(Vendor $vendor): RedirectResponse
    {
        abort_unless(
            $vendor->verification_status === Vendor::STATUS_PENDING,
            422,
            'Only a pending registration can be moved into review.'
        );

        $vendor->update([
            'verification_status' => Vendor::STATUS_UNDER_REVIEW,
            'under_review_at' => now(),
            'verification_notes' => null,
        ]);

        return back()->with('status', "{$vendor->name} is now under review.");
    }

    /**
     * Documents, qualifications and licences checked and fine. The vendor
     * stays under_review — screening alone doesn't make them assignable;
     * they still have to accept the agreement and be mapped — but is asked
     * to accept the agreement now.
     */
    public function approveScreening(Vendor $vendor): RedirectResponse
    {
        abort_unless(
            $vendor->verification_status === Vendor::STATUS_UNDER_REVIEW,
            422,
            'Move the registration into review before approving screening.'
        );
        abort_if($vendor->screening_passed_at, 422, 'Screening has already been approved.');

        $vendor->update([
            'screening_passed_at' => now(),
            'screened_by' => auth()->id(),
        ]);

        $vendor->user?->notify(new VendorScreeningApprovedNotification($vendor));

        return back()->with('status', "{$vendor->name} passed screening and has been asked to accept the partnership agreement.");
    }

    /**
     * Assigns the vendor to the service categories (ServiceType rows) they
     * will receive work in. Replaces the approved set with exactly what is
     * submitted; categories the vendor merely requested at registration and
     * that are not submitted here are dropped.
     *
     * Allowed at any point after screening has started, including for an
     * already-active vendor whose categories change — but an active vendor
     * must always keep at least one, or they'd be assignable to nothing.
     */
    public function mapServices(Request $request, Vendor $vendor): RedirectResponse
    {
        $validated = $request->validate([
            'service_type_ids' => ['present', 'array'],
            'service_type_ids.*' => ['integer', 'distinct', 'exists:service_types,id'],
        ]);

        $ids = collect($validated['service_type_ids'])->map(fn ($id) => (int) $id);

        abort_if(
            $ids->isEmpty() && $vendor->verification_status === Vendor::STATUS_ACTIVE,
            422,
            'An active vendor must stay mapped to at least one service category.'
        );

        // Keep the original approval time/approver for categories that were
        // already approved; only newly approved ones get stamped now.
        $existing = $vendor->serviceTypes()->get()->keyBy('id');

        $sync = $ids->mapWithKeys(function (int $id) use ($existing) {
            $current = $existing->get($id)?->pivot;

            return [$id => [
                'approved_at' => $current?->approved_at ?? now(),
                'approved_by' => $current?->approved_at ? $current->approved_by : auth()->id(),
            ]];
        })->all();

        $vendor->serviceTypes()->sync($sync);

        return back()->with('status', 'Service categories updated.');
    }

    /**
     * under_review -> active. The three things the workflow says must be
     * true first are checked here: documents screened, partnership agreement
     * accepted, mapped to at least one service category.
     */
    public function activate(Vendor $vendor): RedirectResponse
    {
        abort_unless(
            $vendor->verification_status === Vendor::STATUS_UNDER_REVIEW,
            422,
            'Only a vendor under review can be activated.'
        );
        abort_if(! $vendor->screening_passed_at, 422, 'Approve screening before activating this vendor.');
        abort_if(! $vendor->hasAcceptedAgreement(), 422, 'The vendor has not accepted the partnership agreement yet.');
        abort_if(
            $vendor->approvedServiceTypes()->doesntExist(),
            422,
            'Map the vendor to at least one service category before activating.'
        );

        $vendor->update([
            'verification_status' => Vendor::STATUS_ACTIVE,
            'verification_notes' => null,
            'activated_at' => now(),
            'verified_at' => now(),
            'verified_by' => auth()->id(),
            'suspended_at' => null,
            'suspension_reason' => null,
        ]);

        return back()->with('status', "{$vendor->name} is active and can now receive assignments.");
    }

    /**
     * active -> suspended: no NEW assignments while a concern is resolved.
     * Jobs the vendor already has are untouched — suspension only removes
     * eligibility (Vendor::isAssignable()), it doesn't pull work back.
     */
    public function suspend(Request $request, Vendor $vendor): RedirectResponse
    {
        abort_unless(
            $vendor->verification_status === Vendor::STATUS_ACTIVE,
            422,
            'Only an active vendor can be suspended.'
        );

        $validated = $request->validate([
            'suspension_reason' => ['required', 'string', 'max:2000'],
        ]);

        $vendor->update([
            'verification_status' => Vendor::STATUS_SUSPENDED,
            'suspended_at' => now(),
            'suspension_reason' => $validated['suspension_reason'],
        ]);

        return back()->with('status', "{$vendor->name} suspended.");
    }

    /** suspended -> active, once the concern is resolved. */
    public function reinstate(Vendor $vendor): RedirectResponse
    {
        abort_unless(
            $vendor->verification_status === Vendor::STATUS_SUSPENDED,
            422,
            'Only a suspended vendor can be reinstated.'
        );

        $vendor->update([
            'verification_status' => Vendor::STATUS_ACTIVE,
            'suspended_at' => null,
            'suspension_reason' => null,
        ]);

        return back()->with('status', "{$vendor->name} reinstated.");
    }

    /** One of the vendor's supporting documents, for screening. */
    public function document(Vendor $vendor, VendorDocument $document)
    {
        abort_unless($document->vendor_id === $vendor->id, 404);

        return $this->serveStoredFile($document->file_path, $document->original_filename, $document->mime_type);
    }
}
