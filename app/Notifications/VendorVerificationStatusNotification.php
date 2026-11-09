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
            'active' => 'Your vendor profile is now active',
            'under_review' => 'Your vendor registration is under review',
            'suspended' => 'Your vendor profile has been suspended',
            'rejected' => 'Your vendor profile was not approved',
            default => 'Your vendor registration has been received',
        };
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $status = $this->vendor->verification_status;

        $message = (new MailMessage)
            ->subject($this->headline())
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',');

        match ($status) {
            'active' => $message->line('Good news — you have been approved and activated. You are now eligible to receive service assignments.'),
            'under_review' => $message->line('We are now verifying your documents and professional credentials. We will let you know when this is done.'),
            'suspended' => $message->line('You are temporarily ineligible for new assignments while we resolve a concern. Jobs you already have are not affected.'),
            'rejected' => $message->line('We could not approve your profile as it stands. Please review the notes below, update your profile and resubmit.'),
            default => $message->line('We have received your registration and it is awaiting review. We will let you know the outcome.'),
        };

        if ($status === 'rejected' && $this->vendor->verification_notes) {
            $message->line("Reviewer's notes: {$this->vendor->verification_notes}");
        }

        if ($status === 'suspended' && $this->vendor->suspension_reason) {
            $message->line("Reason: {$this->vendor->suspension_reason}");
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
            // One type for every status — resources/js/lib/notifications.ts
            // looks the text and icon up by this key and branches on `status`.
            // (It used to emit 'vendor_verification_<status>', which matched
            // nothing there, so these showed as "New notification".)
            'type' => 'vendor_verification_status_changed',
            'vendor_id' => $this->vendor->id,
            'status' => $this->vendor->verification_status,
            'verification_notes' => $this->vendor->verification_notes,
            'headline' => $this->headline(),
        ];
    }
}
