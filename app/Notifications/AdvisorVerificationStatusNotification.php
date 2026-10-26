<?php

namespace App\Notifications;

use App\Models\Advisor;
use App\Notifications\Channels\SmsChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to the advisor whenever their verification_status changes (see
 * AdvisorObserver): admin verified or rejected them, or their own profile
 * edit put them back to 'pending'.
 */
class AdvisorVerificationStatusNotification extends Notification implements ShouldQueue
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

    private function headline(): string
    {
        return match ($this->advisor->verification_status) {
            'verified' => 'Your advisor profile has been verified',
            'rejected' => 'Your advisor profile was not approved',
            default => 'Your advisor profile is awaiting review',
        };
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $status = $this->advisor->verification_status;

        $message = (new MailMessage)
            ->subject($this->headline())
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',');

        match ($status) {
            'verified' => $message->line('Good news — your profile has been verified. You can now be assigned clients and cases.'),
            'rejected' => $message->line('We could not approve your profile as it stands. Please review the notes below, update your profile and resubmit.'),
            default => $message->line('We have received your profile and it is now awaiting review. We will let you know the outcome.'),
        };

        if ($status === 'rejected' && $this->advisor->verification_notes) {
            $message->line("Reviewer's notes: {$this->advisor->verification_notes}");
        }

        return $message->action('Open your profile', url('/admin/my-advisor-profile'));
    }

    public function toSms(mixed $notifiable): string
    {
        return $this->headline() . '.';
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'advisor_verification_' . $this->advisor->verification_status,
            'advisor_id' => $this->advisor->id,
            'status' => $this->advisor->verification_status,
            'headline' => $this->headline(),
        ];
    }
}
