<?php

namespace App\Notifications;

use App\Models\ServiceOrder;
use App\Support\AdvisorLinks;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * A filing / order changed status (pending_payment, in_progress, completed,
 * cancelled). Sent by ServiceOrderObserver to the client and to the advisor
 * holding the order.
 *
 * Replaces the status-change notification the old per-service observers
 * (Branding / VirtualAddress / DigitalMarketing) used through
 * NotifiesOnOrderStatusChange — those models were folded into ServiceOrder,
 * and ServiceOrderObserver only ever reacted to creation, so nothing told a
 * client their filing had started or finished. The generic
 * OrderStatusChangedNotification isn't reused: its mail links to /orders/{id}
 * (not a client route) and prints the raw status key.
 *
 * $sendMail is false for the 2nd..nth change in a burst (an advisor
 * completing a six-filing case in one click) — every filing still gets its
 * own bell entry, but the inbox gets one email, not six.
 */
class ServiceOrderStatusChangedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    private const LABELS = [
        'pending_payment' => 'awaiting payment',
        'in_progress' => 'in progress',
        'completed' => 'completed',
        'cancelled' => 'cancelled',
    ];

    /** @param  string  $audience  'client' | 'advisor' — picks the link target and wording */
    public function __construct(
        public ServiceOrder $order,
        public string $previousStatus,
        public string $audience,
        public bool $sendMail = true,
    ) {
    }

    /**
     * @return array<int, string>
     */
    public function via(mixed $notifiable): array
    {
        return $this->sendMail ? ['database', 'mail'] : ['database'];
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $label = $this->orderLabel();
        $status = $this->statusLabel($this->order->status);

        $mail = (new MailMessage)
            ->subject("{$label} {$this->order->reference} is now {$status}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',');

        $mail->line($this->audience === 'client'
            ? "Your {$label} ({$this->order->reference}) has moved from {$this->statusLabel($this->previousStatus)} to {$status}."
            : "{$label} ({$this->order->reference}) has moved from {$this->statusLabel($this->previousStatus)} to {$status}.");

        if ($this->audience === 'client' && $this->order->status === 'completed') {
            $mail->line('Thank you for choosing us.');
        }

        return $mail->action('View order', $this->url($notifiable));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'service_order_status_changed',
            'audience' => $this->audience,
            'service_order_id' => $this->order->id,
            'reference' => $this->order->reference,
            'label' => $this->orderLabel(),
            'previous_status' => $this->previousStatus,
            'new_status' => $this->order->status,
            'status_label' => $this->statusLabel($this->order->status),
            'url' => $this->url($notifiable),
        ];
    }

    private function orderLabel(): string
    {
        return $this->order->service?->name ?? 'Order';
    }

    private function statusLabel(?string $status): string
    {
        return self::LABELS[$status] ?? (string) $status;
    }

    private function url(mixed $notifiable): string
    {
        if ($this->audience === 'advisor') {
            return AdvisorLinks::order($notifiable, $this->order);
        }

        // A filing inside a package is viewed on its case's page; a
        // standalone one has its own (see routes/client.php).
        return $this->order->engagement_id
            ? url("/portal/business-registration/{$this->order->engagement_id}")
            : url("/portal/services/orders/{$this->order->id}");
    }
}
