<?php

namespace App\Notifications;

use App\Models\Vendor;
use App\Notifications\Channels\SmsChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to admin/staff when a vendor accepts the partnership agreement
 * (step 3) — the last thing standing between a screened vendor and
 * activation, so it should not depend on someone happening to look.
 */
class VendorAgreementAcceptedNotification extends Notification implements ShouldQueue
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
        return ['database', 'mail'];
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Vendor ready to activate: {$this->vendor->name}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("{$this->vendor->name} has accepted the partnership agreement. Map them to their service categories and activate their profile so they can receive assignments.")
            ->action('Open vendor', url('/admin/vendors/' . $this->vendor->id));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'vendor_agreement_accepted',
            'vendor_id' => $this->vendor->id,
            'name' => $this->vendor->name,
        ];
    }
}
