<?php

namespace App\Notifications;

use App\Models\Engagement;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to admin/staff (excluding whoever made the change) when an
 * engagement's SLA status moves into 'at_risk' or 'breached' — see
 * EngagementObserver's doc comment.
 */
class EngagementSlaAtRiskNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Engagement $engagement)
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
        $breached = $this->engagement->sla_status === 'breached';

        return (new MailMessage)
            ->subject(($breached ? 'SLA breached' : 'SLA at risk').": {$this->engagement->reference}")
            ->greeting('Hi '.($notifiable->name ?? 'there').',')
            ->line($breached
                ? "Engagement {$this->engagement->reference} has breached its SLA and needs attention."
                : "Engagement {$this->engagement->reference} is at risk of missing its SLA.")
            ->action('View engagement', url("/admin/engagements/{$this->engagement->id}"));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'engagement_sla_at_risk',
            'engagement_id' => $this->engagement->id,
            'reference' => $this->engagement->reference,
            'status' => $this->engagement->sla_status,
        ];
    }
}
