<?php

namespace App\Notifications;

use App\Models\ComplianceObligation;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Admin/staff counterpart to ComplianceObligationDueNotification, which
 * only ever notifies the client. Sent from the same daily
 * compliance:send-reminders run (see SendComplianceReminders) — same
 * obligations, same throttle window, just a second audience with
 * copy aimed at the review/chase side rather than the "please file
 * this" side. This is what gives Admin\DashboardController::
 * attention()'s 'compliance_overdue'/'compliance_due_soon' cards a
 * real-time notification behind them, same as the other five cards.
 */
class ComplianceObligationAttentionNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public ComplianceObligation $obligation)
    {
    }

    /**
     * @return array<int, string>
     */
    public function via(mixed $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $obligation = $this->obligation;
        $overdue = (int) $obligation->days_left < 0;

        return (new MailMessage)
            ->subject(($overdue ? 'Overdue' : 'Due soon').": {$obligation->reference}")
            ->greeting('Hi '.($notifiable->name ?? 'there').',')
            ->line(($overdue
                ? "Compliance obligation \"{$obligation->type}\" ({$obligation->reference}) is overdue."
                : "Compliance obligation \"{$obligation->type}\" ({$obligation->reference}) is due soon.")
                .' Client: '.($obligation->client?->name ?? 'N/A'))
            ->line('Due date: '.$obligation->due_date->format('d M Y'))
            ->action('Review obligation', url('/admin/compliance-obligations'));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'compliance_obligation_attention',
            'obligation_id' => $this->obligation->id,
            'reference' => $this->obligation->reference,
            'obligation_type' => $this->obligation->type,
            'due_date' => $this->obligation->due_date->toDateString(),
            'days_left' => $this->obligation->days_left,
        ];
    }
}
