<?php

namespace App\Observers;

use App\Enums\UserRole;
use App\Models\Advisor;
use App\Models\User;
use App\Notifications\AdvisorProfileSubmittedNotification;
use App\Notifications\AdvisorVerificationStatusNotification;
use Illuminate\Support\Facades\Notification;

/**
 * Mirrors VendorObserver. Every transition of verification_status is a
 * plain update() — the advisor's own profile edit resetting it to
 * 'pending' (AdvisorProfileController) and admin's verify()/reject()
 * (AdvisorController) — so one wasChanged() check covers all three.
 *
 * The advisor is told about every change; admin/staff are told only about
 * the 'pending' one, the single direction where someone else made the
 * change and they now have something to review. Creation (the invite) is
 * deliberately NOT observed: nothing has been submitted yet.
 */
class AdvisorObserver
{
    public function updated(Advisor $advisor): void
    {
        if (! $advisor->wasChanged('verification_status')) {
            return;
        }

        $advisor->user?->notify(new AdvisorVerificationStatusNotification($advisor));

        if ($advisor->verification_status === 'pending') {
            $reviewers = User::whereIn('role', [UserRole::Admin->value, UserRole::Staff->value])->get();

            Notification::send($reviewers, new AdvisorProfileSubmittedNotification($advisor));
        }
    }
}
