<?php

namespace App\Notifications;

use App\Models\Vendor;
use App\Notifications\Channels\SmsChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to the vendor whenever their verification_status changes (see
 * VendorObserver): admin verified or rejected them, or their own profile
 * edit put them back to 'pending'. The admin/staff side of the 'pending'
 * transition is VendorProfileSubmittedNotification.
 */
class VendorVerificationStatusNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Vendor $vendor)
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
        return match ($this->vendor->verification_status) {
            'verified' => 'Your vendor profile has been verified',
            'rejected' => 'Your vendor profile was not approved',
            default => 'Your vendor profile is awaiting review',
        };
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $status = $this->vendor->verification_status;

        $message = (new MailMessage)
            ->subject($this->headline())
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',');

        match ($status) {
            'verified' => $message->line('Good news — your profile has been verified. You can now be assigned work.'),
            'rejected' => $message->line('We could not approve your profile as it stands. Please review the notes below, update your profile and resubmit.'),
            default => $message->line('We have received your profile and it is now awaiting review. We will let you know the outcome.'),
        };

        if ($status === 'rejected' && $this->vendor->verification_notes) {
            $message->line("Reviewer's notes: {$this->vendor->verification_notes}");
        }

        return $message->action('Open your profile', url('/admin/my-profile'));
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
            'type' => 'vendor_verification_' . $this->vendor->verification_status,
            'vendor_id' => $this->vendor->id,
            'status' => $this->vendor->verification_status,
            'headline' => $this->headline(),
        ];
    }
}
