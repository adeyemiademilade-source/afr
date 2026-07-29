<?php

namespace App\Notifications;

use App\Notifications\Channels\SmsChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Shared notification for any order-like model (BrandingOrder,
 * VirtualAddressOrder, DigitalMarketingOrder) that has a `reference`
 * and `status` column — see the matching Observers.
 */
class OrderStatusChangedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public Model $order,
        public string $orderLabel,
        public string $previousStatus,
        public string $newStatus,
    ) {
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
            ->subject("{$this->orderLabel} {$this->order->reference} is now {$this->newStatus}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("Your {$this->orderLabel} ({$this->order->reference}) changed status from \"{$this->previousStatus}\" to \"{$this->newStatus}\".")
            ->action('View order', url("/orders/{$this->order->id}"));
    }

    public function toSms(mixed $notifiable): string
    {
        return "{$this->orderLabel} {$this->order->reference}: status changed to {$this->newStatus}.";
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'order_status_changed',
            'order_type' => $this->order::class,
            'order_id' => $this->order->id,
            'reference' => $this->order->reference,
            'label' => $this->orderLabel,
            'previous_status' => $this->previousStatus,
            'new_status' => $this->newStatus,
        ];
    }
}