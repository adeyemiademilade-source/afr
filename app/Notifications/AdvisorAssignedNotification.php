<?php

namespace App\Notifications;

use App\Models\Engagement;
use App\Models\ServiceOrder;
use App\Support\AdvisorLinks;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Tells an advisor they've been given work: a whole case (Engagement) or a
 * single filing (ServiceOrder) — the advisor-side counterpart of
 * CallBookingAssignedNotification. Fired by EngagementObserver /
 * ServiceOrderObserver whenever advisor_id lands on a record, whoever sets it.
 *
 * Mail/database only, same reasoning as ServiceOrderUnpaidNotification.
 */
class AdvisorAssignedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Engagement|ServiceOrder $work)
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
        $label = $this->label();
        $client = $this->work->client?->name;

        return (new MailMessage)
            ->subject("New {$this->kind()} assigned to you: {$this->work->reference}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("You've been assigned {$label} ({$this->work->reference})" . ($client ? " for {$client}." : '.'))
            ->action('Open ' . $this->kind(), $this->url($notifiable));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'advisor_work_assigned',
            'kind' => $this->kind(),
            'reference' => $this->work->reference,
            'label' => $this->label(),
            'client' => $this->work->client?->name,
            'url' => $this->url($notifiable),
        ];
    }

    private function kind(): string
    {
        return $this->work instanceof Engagement ? 'case' : 'order';
    }

    private function label(): string
    {
        return $this->work instanceof Engagement
            ? ($this->work->package?->name ?? 'a case')
            : ($this->work->service?->name ?? 'an order');
    }

    private function url(mixed $notifiable): string
    {
        return $this->work instanceof Engagement
            ? AdvisorLinks::engagement($notifiable, $this->work)
            : AdvisorLinks::order($notifiable, $this->work);
    }
}
