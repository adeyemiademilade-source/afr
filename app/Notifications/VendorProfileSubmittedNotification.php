<?php

namespace App\Notifications;

use App\Models\Vendor;
use App\Notifications\Channels\SmsChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to admin/staff — never the vendor themselves, see
 * VendorVerificationStatusNotification for that side — when a vendor's
 * profile goes to 'pending', so review isn't purely something they have
 * to remember to go check for.
 */
class VendorProfileSubmittedNotification extends Notification implements ShouldQueue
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

    public function toMail(mixed $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Vendor profile awaiting review: {$this->vendor->name}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("{$this->vendor->name} submitted their profile for review — it needs to be verified before they can be assigned any work.")
            ->action('Review vendor', url('/admin/vendors'));
    }

    public function toSms(mixed $notifiable): string
    {
        return "{$this->vendor->name} submitted their vendor profile for review.";
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'vendor_profile_submitted',
            'vendor_id' => $this->vendor->id,
            'name' => $this->vendor->name,
        ];
    }
}
