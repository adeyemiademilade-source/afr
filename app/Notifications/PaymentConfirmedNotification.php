<?php

namespace App\Notifications;

use App\Models\Payment;
use App\Notifications\Channels\SmsChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class PaymentConfirmedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Payment $payment)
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
            ->subject("Payment {$this->payment->reference} confirmed")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line('We\'ve confirmed your payment of ₦' . number_format((float) $this->payment->amount, 2) . ' for ' . $this->payment->payableLabel() . '.')
            ->line('Reference: ' . $this->payment->reference)
            ->action('View receipt', url("/payments/{$this->payment->id}"));
    }

    public function toSms(mixed $notifiable): string
    {
        return "Payment {$this->payment->reference} of ₦" . number_format((float) $this->payment->amount, 2) . ' confirmed. Thank you.';
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'payment_confirmed',
            'payment_id' => $this->payment->id,
            'reference' => $this->payment->reference,
            'amount' => $this->payment->amount,
            'payable_label' => $this->payment->payableLabel(),
        ];
    }
}