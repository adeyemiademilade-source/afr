<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BrandingOrder;
use App\Models\DigitalMarketingOrder;
use App\Models\Engagement;
use App\Models\JobAssignment;
use App\Models\Vendor;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use App\Models\ServiceOrder;

/**
 * Lets staff/admin assign a vendor to a record from any of the modules
 * mentioned (branding, digital marketing, business registration/
 * engagements) without needing a bespoke "assign vendor" action on each
 * of those controllers individually — this is the one shared endpoint.
 *
 * ASSUMPTION: model class names below (BrandingOrder, DigitalMarketingOrder,
 * Engagement) follow standard Laravel resource-controller-to-model naming
 * from BrandingOrderController/DigitalMarketingOrderController/
 * EngagementController — I haven't seen those model files directly, so
 * verify these match your actual App\Models classes.
 *
 * Add to routes/admin.php (inside the existing admin.php group):
 *   Route::post('job-assignments', [JobAssignmentController::class, 'store'])
 *       ->middleware('role:admin,staff')
 *       ->name('job-assignments.store');
 *   Route::patch('job-assignments/{jobAssignment}/status', [JobAssignmentController::class, 'updateStatus'])
 *       ->middleware('role:admin,staff')
 *       ->name('job-assignments.update-status');
 */
class JobAssignmentController extends Controller
{
    /**
     * Short key => model class. Never accept a raw class-name string from
     * the request directly (that would let a request instantiate/query
     * arbitrary classes) — only these three are assignable.
     */
    private const ASSIGNABLE_TYPES = [
        'branding-order' => BrandingOrder::class,
        'digital-marketing-order' => DigitalMarketingOrder::class,
        'engagement' => Engagement::class,
        'service-order' => ServiceOrder::class,
    ];

    public function store(Request $request)
    {
        $validated = $request->validate([
            'vendor_id' => ['required', 'exists:vendors,id'],
            'assignable_type' => ['required', Rule::in(array_keys(self::ASSIGNABLE_TYPES))],
            'assignable_id' => ['required', 'integer'],
            // The scope and delivery timeline the vendor is being asked to
            // accept (optional — shown on their job page when set).
            'due_at' => ['nullable', 'date', 'after_or_equal:today'],
            'scope_notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $modelClass = self::ASSIGNABLE_TYPES[$validated['assignable_type']];
        $assignable = $modelClass::findOrFail($validated['assignable_id']);

        $vendor = Vendor::findOrFail($validated['vendor_id']);

        // Only an ACTIVE vendor — one who completed registration, passed
        // screening, accepted the partnership agreement and was mapped and
        // activated (see Admin\VendorOnboardingController) — can be given
        // work. Never bypassable by picking a vendor_id directly: this is
        // the one shared entry point for creating a JobAssignment.
        abort_unless($vendor->isAssignable(), 422, match (true) {
            $vendor->verification_status === Vendor::STATUS_SUSPENDED => 'This vendor is suspended and cannot be assigned new jobs until reinstated.',
            $vendor->verification_status === Vendor::STATUS_ACTIVE => 'This vendor has been deactivated and cannot be assigned new jobs.',
            default => 'This vendor cannot be assigned a job at this moment, pending a review of their application.',
        });

        // Suitability: a vendor mapped to specific service categories only
        // gets work in those. Vendors with no mappings at all (set up before
        // mapping existed) stay unrestricted — see Vendor::coversServiceType().
        if ($assignable instanceof ServiceOrder) {
            $assignable->loadMissing('service.serviceType:id,name');
            $typeId = $assignable->service?->service_type_id;

            abort_unless(
                $vendor->coversServiceType($typeId),
                422,
                'This vendor is not mapped to the "' . ($assignable->service?->serviceType?->name ?? 'service') . '" category. Map them to it on the vendor page first.'
            );
        }

        $assignment = JobAssignment::create([
            'vendor_id' => $validated['vendor_id'],
            'assignable_type' => $modelClass,
            'assignable_id' => $assignable->id,
            'assigned_by' => auth()->id(),
            'status' => 'pending',
            // The vendor has to accept the scope and timeline before
            // starting — see VendorJobController::respond().
            'acceptance_status' => 'pending',
            'due_at' => $validated['due_at'] ?? null,
            'scope_notes' => $validated['scope_notes'] ?? null,
        ]);

        return back()->with('jobAssignment', $assignment);
    }

    /**
     * Change the scope and/or delivery date of an existing assignment. The
     * vendor is notified (see JobAssignmentObserver). Acceptance is NOT
     * reset: a job the vendor already accepted stays accepted, and the
     * notification is how they find out the terms moved.
     */
    public function update(Request $request, JobAssignment $jobAssignment)
    {
        abort_if(
            $jobAssignment->status === 'completed',
            422,
            'The scope and due date of a completed job can no longer be changed.'
        );

        abort_if(
            $jobAssignment->acceptance_status === 'declined',
            422,
            'The vendor declined this assignment — reassign the job instead of editing it.'
        );

        $validated = $request->validate([
            'due_at' => ['nullable', 'date'],
            'scope_notes' => ['nullable', 'string', 'max:2000'],
        ]);

        // A date already on file may be in the past (job running late);
        // only a date the admin is newly setting has to be today or later.
        $dueAt = $validated['due_at'] ?? null;
        if ($dueAt
            && $dueAt !== $jobAssignment->due_at?->toDateString()
            && Carbon::parse($dueAt)->lt(Carbon::today())) {
            throw ValidationException::withMessages([
                'due_at' => 'The due date cannot be in the past.',
            ]);
        }

        $changes = [];
        foreach (['due_at', 'scope_notes'] as $field) {
            if (array_key_exists($field, $validated)) {
                $changes[$field] = filled($validated[$field]) ? $validated[$field] : null;
            }
        }

        $jobAssignment->update($changes);

        return back()->with('status', 'Scope and due date updated.');
    }

    public function updateStatus(Request $request, JobAssignment $jobAssignment)
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(JobAssignment::STATUSES)],
        ]);

        $jobAssignment->update([
            'status' => $validated['status'],
            'completed_at' => $validated['status'] === 'completed' ? now() : null,
        ]);

        return back();
    }

    /**
     * Approves the vendor's currently-submitted invoice — the trigger
     * point for counting it toward that vendor's total disbursement
     * (see Admin\VendorController::show()'s disbursement sum, which
     * only totals approved invoices). Locks the invoice from further
     * vendor edits (see VendorJobController::submitQuote's guard).
     */
    public function approveQuote(JobAssignment $jobAssignment)
    {
        abort_unless(
            $jobAssignment->quote_status === 'submitted',
            422,
            'Only a submitted invoice can be approved.'
        );

        $jobAssignment->update([
            'quote_status' => 'approved',
            'quote_reviewed_by' => auth()->id(),
            'quote_reviewed_at' => now(),
            'quote_review_notes' => null,
        ]);

        return back()->with('status', 'Invoice approved.');
    }

    /**
     * Sends the vendor's invoice back with feedback on what to fix —
     * shown on their own job detail page (VendorJobController::show).
     * The vendor can then edit the lines and resubmit, which reopens
     * review (quote_status back to 'submitted').
     */
    public function returnQuote(Request $request, JobAssignment $jobAssignment)
    {
        abort_unless(
            $jobAssignment->quote_status === 'submitted',
            422,
            'Only a submitted invoice can be returned.'
        );

        $validated = $request->validate([
            'quote_review_notes' => ['required', 'string', 'max:2000'],
        ]);

        $jobAssignment->update([
            'quote_status' => 'returned',
            'quote_reviewed_by' => auth()->id(),
            'quote_reviewed_at' => now(),
            'quote_review_notes' => $validated['quote_review_notes'],
        ]);

        return back()->with('status', 'Invoice returned to vendor for changes.');
    }
}