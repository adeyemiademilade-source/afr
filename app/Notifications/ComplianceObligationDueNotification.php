<?php

namespace App\Notifications;

use App\Models\ComplianceObligation;
use App\Notifications\Channels\SmsChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ComplianceObligationDueNotification extends Notification implements ShouldQueue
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
        return ['database', 'mail', SmsChannel::class];
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $obligation = $this->obligation;

        return (new MailMessage)
            ->subject("Compliance obligation {$obligation->reference} is {$this->urgencyLabel()}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("Your compliance obligation \"{$obligation->type}\" ({$obligation->reference}) is {$this->urgencyLabel()}.")
            ->line('Due date: ' . $obligation->due_date->format('d M Y'))
            ->action('View obligation', url("/compliance/{$obligation->id}"))
            ->line('Please take action to stay compliant.');
    }

    public function toSms(mixed $notifiable): string
    {
        $obligation = $this->obligation;

        return "Reminder: obligation {$obligation->reference} ({$obligation->type}) is {$this->urgencyLabel()}. Due {$obligation->due_date->format('d/m/Y')}.";
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'compliance_obligation_due',
            'obligation_id' => $this->obligation->id,
            'reference' => $this->obligation->reference,
            'obligation_type' => $this->obligation->type,
            'due_date' => $this->obligation->due_date->toDateString(),
            'days_left' => $this->obligation->days_left,
        ];
    }

    protected function urgencyLabel(): string
    {
        $days = (int) $this->obligation->days_left;

        return match (true) {
            $days < 0 => 'overdue by ' . abs($days) . ' day' . (abs($days) === 1 ? '' : 's'),
            $days === 0 => 'due today',
            default => "due in {$days} day" . ($days === 1 ? '' : 's'),
        };
    }
}