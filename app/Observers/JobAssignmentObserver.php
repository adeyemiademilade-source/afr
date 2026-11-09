<?php

namespace App\Observers;

use App\Models\JobAssignment;
use App\Notifications\JobAssignmentAssignedNotification;
use App\Notifications\JobAssignmentResponseNotification;
use App\Notifications\JobAssignmentStatusChangedNotification;
use App\Notifications\JobAssignmentTermsUpdatedNotification;
use Illuminate\Support\Facades\Auth;

class JobAssignmentObserver
{
    public function created(JobAssignment $assignment): void
    {
        $assignment->vendor?->user?->notify(new JobAssignmentAssignedNotification($assignment));
    }

    /**
     * Status can move either from admin/staff (job-assignments/{id}/status,
     * role:admin,staff) or from the vendor themselves (my-jobs/{id}/progress,
     * role:vendor) — see admin.php. Notify whichever side didn't make the
     * change, and skip notifying the actor themselves.
     */
    public function updated(JobAssignment $assignment): void
    {
        // The vendor accepting or declining the assignment (step 5 of the
        // onboarding workflow). Only the assigner needs to hear it — the
        // vendor made the change themselves.
        if ($assignment->wasChanged('acceptance_status')
            && in_array($assignment->acceptance_status, ['accepted', 'declined'], true)
            && $assignment->assigned_by
            && $assignment->assigned_by !== Auth::id()) {
            $assignment->assignedBy?->notify(new JobAssignmentResponseNotification($assignment));
        }

        // Admin changed the scope or delivery date. Tell the vendor, unless
        // the vendor is the one making the change.
        if ($assignment->wasChanged(['due_at', 'scope_notes'])) {
            $vendorUser = $assignment->vendor?->user;

            if ($vendorUser && $vendorUser->id !== Auth::id()) {
                $vendorUser->notify(new JobAssignmentTermsUpdatedNotification($assignment));
            }
        }

        if (! $assignment->wasChanged('status')) {
            return;
        }

        $notification = new JobAssignmentStatusChangedNotification(
            $assignment,
            (string) $assignment->getOriginal('status'),
            (string) $assignment->status,
        );

        $actorId = Auth::id();

        if ($actorId !== $assignment->assigned_by) {
            $assignment->assignedBy?->notify($notification);
        }

        $vendorUser = $assignment->vendor?->user;

        if ($vendorUser && $vendorUser->id !== $actorId) {
            $vendorUser->notify($notification);
        }
    }
}