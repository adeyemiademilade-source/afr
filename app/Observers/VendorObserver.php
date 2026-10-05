<?php

namespace App\Observers;

use App\Enums\UserRole;
use App\Models\User;
use App\Models\Vendor;
use App\Notifications\VendorProfileSubmittedNotification;
use App\Notifications\VendorVerificationStatusNotification;
use Illuminate\Support\Facades\Notification;

class VendorObserver
{
    /**
     * Covers all three transitions with one check: the vendor's own
     * profile edit resetting status to 'pending' (VendorProfileController),
     * and admin's verify()/reject() (VendorController) — every one of
     * them is a plain update() to verification_status, so wasChanged()
     * catches them all the same way DocumentObserver catches approve/
     * reject. The vendor is notified either way (see
     * VendorVerificationStatusNotification); admin/staff are notified
     * only on the 'pending' transition — that's the one direction where
     * someone other than them made the change and they need to act on
     * it. No actor-skip needed here (unlike JobAssignmentObserver): the
     * vendor never sets their own status to verified/rejected, so
     * there's no case of notifying someone about their own action.
     */
    public function updated(Vendor $vendor): void
    {
        if (! $vendor->wasChanged('verification_status')) {
            return;
        }

        $vendor->user?->notify(new VendorVerificationStatusNotification($vendor));

        if ($vendor->verification_status === 'pending') {
            // Every admin/staff user, not just whoever happens to be
            // looking — a submitted profile shouldn't depend on one
            // specific person remembering to check /admin/vendors.
            // Note: today only $admin actually has the 'vendors' module
            // (see ModuleSeeder) — staff get notified too since they may
            // be granted it later, but can't yet act on this themselves.
            $reviewers = User::whereIn('role', [UserRole::Admin->value, UserRole::Staff->value])->get();

            Notification::send($reviewers, new VendorProfileSubmittedNotification($vendor));
        }
    }
}
