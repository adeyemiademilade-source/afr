<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BrandingOrder;
use App\Models\DigitalMarketingOrder;
use App\Models\Engagement;
use App\Models\JobAssignment;
use App\Models\Vendor;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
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
        ]);

        $modelClass = self::ASSIGNABLE_TYPES[$validated['assignable_type']];
        $assignable = $modelClass::findOrFail($validated['assignable_id']);

        $assignment = JobAssignment::create([
            'vendor_id' => $validated['vendor_id'],
            'assignable_type' => $modelClass,
            'assignable_id' => $assignable->id,
            'assigned_by' => auth()->id(),
            'status' => 'pending',
        ]);

        return back()->with('jobAssignment', $assignment);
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
}