<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\ComplianceObligation;
use App\Models\User;
use App\Notifications\ComplianceObligationAttentionNotification;
use App\Notifications\ComplianceObligationDueNotification;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Notification;

class SendComplianceReminders extends Command
{
    protected $signature = 'compliance:send-reminders';

    protected $description = 'Notify clients about compliance obligations that are due soon or overdue.';

    public function handle(): int
    {
        $obligations = ComplianceObligation::query()
            ->whereNotIn('status', ['completed', 'cancelled'])
            ->whereNull('completed_at')
            ->with('client.user')
            ->get()
            ->filter(fn (ComplianceObligation $obligation) => $this->shouldRemind($obligation));

        // Admin/staff review side — see Admin\DashboardController::
        // attention()'s 'compliance_overdue'/'compliance_due_soon' cards.
        // Same throttle window as the client reminders below (reusing
        // last_reminder_sent_at rather than adding a second tracking
        // column), just a different audience and copy.
        $reviewers = User::whereIn('role', [UserRole::Admin->value, UserRole::Staff->value])->get();

        foreach ($obligations as $obligation) {
            $user = $obligation->client?->user;

            if ($user) {
                $user->notify(new ComplianceObligationDueNotification($obligation));
            }

            Notification::send($reviewers, new ComplianceObligationAttentionNotification($obligation));

            $obligation->increment('reminder_count');
            $obligation->update(['last_reminder_sent_at' => now()]);
        }

        $this->info("Sent {$obligations->count()} compliance reminder(s).");

        return self::SUCCESS;
    }

    /**
     * Remind once the obligation is inside a 7-day window (or already
     * overdue), throttled to roughly once per day so a more frequent
     * scheduler run won't double-send.
     */
    protected function shouldRemind(ComplianceObligation $obligation): bool
    {
        if ($obligation->days_left > 7) {
            return false;
        }

        if (! $obligation->last_reminder_sent_at) {
            return true;
        }

        return $obligation->last_reminder_sent_at->lt(now()->subHours(20));
    }
}