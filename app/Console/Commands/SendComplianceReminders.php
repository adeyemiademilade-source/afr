<?php

namespace App\Console\Commands;

use App\Models\ComplianceObligation;
use App\Notifications\ComplianceObligationDueNotification;
use Illuminate\Console\Command;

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

        foreach ($obligations as $obligation) {
            $user = $obligation->client?->user;

            if (! $user) {
                continue;
            }

            $user->notify(new ComplianceObligationDueNotification($obligation));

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