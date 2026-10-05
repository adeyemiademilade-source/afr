<?php

namespace App\Notifications;

use App\Models\ServiceOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to admin/staff when a new order is created still awaiting
 * payment — see ServiceOrderObserver's doc comment. Mail/database only,
 * same reasoning as QuoteRequestSubmittedNotification.
 */
class ServiceOrderUnpaidNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public ServiceOrder $order)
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
        $serviceName = $this->order->service?->name ?? 'a service';

        return (new MailMessage)
            ->subject("New order awaiting payment: {$this->order->reference}")
            ->greeting('Hi '.($notifiable->name ?? 'there').',')
            ->line("A new order for {$serviceName} ({$this->order->reference}) was just created and is awaiting payment.")
            ->action('View order', url("/admin/service-orders/{$this->order->id}"));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'service_order_unpaid',
            'service_order_id' => $this->order->id,
            'reference' => $this->order->reference,
            'label' => $this->order->service?->name,
            'amount' => (string) $this->order->amount,
        ];
    }
}
