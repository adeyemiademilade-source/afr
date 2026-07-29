<?php

namespace App\Observers;

use App\Models\JobAssignment;
use App\Notifications\JobAssignmentAssignedNotification;
use App\Notifications\JobAssignmentStatusChangedNotification;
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