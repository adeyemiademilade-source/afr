<?php

namespace App\Observers\Concerns;

use App\Models\Advisor;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Auth;

/**
 * Shared by the observers that tell an advisor something needs them.
 * Never notifies whoever made the change — an admin assigning themselves
 * (or an advisor acting on their own case) already knows, same reasoning as
 * EngagementObserver / JobAssignmentObserver.
 */
trait NotifiesAdvisor
{
    protected function notifyAdvisor(?int $advisorId, Notification $notification): void
    {
        if (! $advisorId) {
            return;
        }

        $user = Advisor::with('user')->find($advisorId)?->user;

        if (! $user || (int) $user->id === (int) Auth::id()) {
            return;
        }

        $user->notify($notification);
    }
}
