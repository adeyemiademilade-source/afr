<?php

namespace App\Notifications;

use App\Models\Advisor;
use App\Notifications\Channels\SmsChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to admin/staff when an advisor's profile goes to 'pending', so review
 * isn't something they have to remember to check. The advisor's own side is
 * AdvisorVerificationStatusNotification.
 */
class AdvisorProfileSubmittedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Advisor $advisor)
    {
    }

    /**
     * @return array<int, string>
     */
    public function via(mixed $notifiable): array
    {
        return ['database', 'mail', SmsChannel::class];
    }

    private function advisorName(): string
    {
        return $this->advisor->user?->name ?? $this->advisor->reference;
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Advisor profile awaiting review: {$this->advisorName()}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("{$this->advisorName()} submitted their profile for review — it needs to be verified before they can be assigned any clients or cases.")
            ->action('Review advisor', url('/admin/advisors'));
    }

    public function toSms(mixed $notifiable): string
    {
        return "{$this->advisorName()} submitted their advisor profile for review.";
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'advisor_profile_submitted',
            'advisor_id' => $this->advisor->id,
            'name' => $this->advisorName(),
        ];
    }
}
