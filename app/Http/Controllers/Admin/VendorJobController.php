<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\JobAssignment;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Vendor's own view of jobs assigned to them, and the ability to record
 * progress. Every method scopes to $request->user()->vendor — a vendor
 * can only ever see/touch their own assignments, never another vendor's.
 *
 * Add to routes/admin.php, inside the existing admin.php group:
 *   Route::get('my-jobs', [VendorJobController::class, 'index'])
 *       ->middleware('role:vendor')
 *       ->name('vendor.jobs.index');
 *   Route::patch('my-jobs/{jobAssignment}/progress', [VendorJobController::class, 'updateProgress'])
 *       ->middleware('role:vendor')
 *       ->name('vendor.jobs.update-progress');
 */
class VendorJobController extends Controller
{
    public function index(Request $request): Response
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor, 403, 'No vendor profile is linked to this account.');

        return Inertia::render('admin/dashboards/vendor-jobs', [
            'jobs' => $vendor->jobAssignments()
                ->with('assignable')
                ->latest()
                ->get(),
        ]);
    }

    public function updateProgress(Request $request, JobAssignment $jobAssignment)
    {
        $vendor = $request->user()->vendor;

        // A vendor can only update their own assignments — never trust
        // the {jobAssignment} route param alone without this check.
        abort_if(! $vendor || $jobAssignment->vendor_id !== $vendor->id, 403);

        $validated = $request->validate([
            'status' => ['required', Rule::in(JobAssignment::STATUSES)],
            'progress_notes' => ['nullable', 'string'],
        ]);

        $jobAssignment->update([
            'status' => $validated['status'],
            'progress_notes' => $validated['progress_notes'] ?? $jobAssignment->progress_notes,
            'completed_at' => $validated['status'] === 'completed' ? now() : null,
        ]);

        return back();
    }
}