<?php

namespace App\Observers;

use App\Models\Vendor;
use App\Notifications\VendorProfileSubmittedNotification;
use App\Notifications\VendorVerificationStatusNotification;
use Illuminate\Support\Facades\Notification;

class VendorObserver
{
    /**
     * Covers every status transition with one check: the vendor's own
     * profile edit resetting status to 'pending' (VendorProfileController),
     * admin's review/activate/suspend/reinstate/request-changes
     * (Admin\VendorOnboardingController, VendorController::reject()) — every
     * one of them is a plain update() to verification_status, so
     * wasChanged() catches them all the same way DocumentObserver catches
     * approve/reject. The vendor is notified either way (see
     * VendorVerificationStatusNotification); admin/staff are notified only on
     * the 'pending' transition — that's the one direction where someone other
     * than them made the change and they need to act on it. No actor-skip
     * needed here (unlike JobAssignmentObserver): the vendor never moves their
     * own status beyond 'pending', so there's no case of notifying someone
     * about their own action.
     *
     * A brand-new public registration is announced to reviewers by
     * VendorRegistrationController itself, after its transaction commits —
     * creating the row does not pass through here as a status CHANGE.
     */
    public function updated(Vendor $vendor): void
    {
        if (! $vendor->wasChanged('verification_status')) {
            return;
        }

        $vendor->user?->notify(new VendorVerificationStatusNotification($vendor));

        if ($vendor->verification_status === Vendor::STATUS_PENDING) {
            // Every admin/staff user, not just whoever happens to be
            // looking — a submitted profile shouldn't depend on one
            // specific person remembering to check /admin/vendors.
            // Note: today only $admin actually has the 'vendors' module
            // (see ModuleSeeder) — staff get notified too since they may
            // be granted it later, but can't yet act on this themselves.
            Notification::send(Vendor::reviewers(), new VendorProfileSubmittedNotification($vendor));
        }
    }
}
