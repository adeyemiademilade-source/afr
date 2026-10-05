<?php

namespace App\Observers;

use App\Enums\UserRole;
use App\Models\Engagement;
use App\Models\User;
use App\Notifications\AdvisorAssignedNotification;
use App\Notifications\EngagementSlaAtRiskNotification;
use App\Observers\Concerns\NotifiesAdvisor;
use App\Support\CaseActivityLog;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Notification;

/**
 * Notifies admin/staff when an engagement's sla_status moves into
 * 'at_risk' or 'breached' — the create-time counterpart to
 * Admin\DashboardController::attention()'s 'engagements_at_risk' card,
 * which previously had no notification behind it: sla_status is set
 * manually (Admin\EngagementController::update()), so there was no way
 * for anyone other than whoever changed it to find out short of loading
 * the dashboard themselves.
 *
 * Skips notifying whoever just made the change, same reasoning as
 * JobAssignmentObserver::updated() — they already know, since they're
 * the one who set it.
 */
class EngagementObserver
{
    use NotifiesAdvisor;

    /**
     * A case created with an advisor already on it (Admin\EngagementController::
     * store()) — they hear about it like any other assignment.
     */
    public function created(Engagement $engagement): void
    {
        CaseActivityLog::engagementCreated($engagement);

        $this->notifyAdvisor($engagement->advisor_id, new AdvisorAssignedNotification($engagement));
    }

    public function updated(Engagement $engagement): void
    {
        // Audit trail first — the early returns below are about notifying, not logging.
        CaseActivityLog::engagementUpdated($engagement);

        // Assigned (or re-assigned) to an advisor — tell the new owner. The
        // filings the assign action syncs onto them are a query update that
        // fires no model events, so this one notification covers the case.
        if ($engagement->wasChanged('advisor_id')) {
            $this->notifyAdvisor($engagement->advisor_id, new AdvisorAssignedNotification($engagement));
        }

        if (! $engagement->wasChanged('sla_status')) {
            return;
        }

        if (! in_array($engagement->sla_status, ['at_risk', 'breached'], true)) {
            return;
        }

        $actorId = Auth::id();

        $reviewers = User::whereIn('role', [UserRole::Admin->value, UserRole::Staff->value])
            ->where('id', '!=', $actorId)
            ->get();

        Notification::send($reviewers, new EngagementSlaAtRiskNotification($engagement));
    }
}
