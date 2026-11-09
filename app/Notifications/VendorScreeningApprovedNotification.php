<?php

namespace App\Notifications;

use App\Models\Vendor;
use App\Notifications\Channels\SmsChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to the vendor when DASformation finishes verification & screening
 * (step 2): the next thing asked of them is to accept the partnership
 * agreement (step 3). Fired explicitly from
 * Admin\VendorOnboardingController::approveScreening — screening is not a
 * status change, so VendorObserver does not see it.
 */
class VendorScreeningApprovedNotification extends Notification implements ShouldQueue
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
            ->subject('Your documents are verified — one step left')
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line('Good news — we have verified your registration documents and credentials.')
            ->line('To continue, please read and accept the DASformation partnership agreement. Once you have, we will map you to your service categories and activate your profile.')
            ->action('Review the agreement', url('/admin/my-agreement'));
    }

    public function toSms(mixed $notifiable): string
    {
        return 'Your DASformation vendor documents are verified. Please accept the partnership agreement to continue.';
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'vendor_screening_approved',
            'vendor_id' => $this->vendor->id,
            'headline' => 'Your documents are verified — please accept the partnership agreement',
        ];
    }
}
