<?php

namespace App\Notifications;

use App\Models\Payment;
use App\Notifications\Channels\SmsChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Tells the client a payment was refunded (Payment::refund()).
 *
 * This is the only message they get for a refund: the order it cancels
 * would otherwise also send a generic "your order changed status" email, so
 * ServiceOrderObserver skips that one when the change is a refund.
 *
 * The staff-entered refund reason is an internal note ("duplicate charge",
 * "service not delivered"…), so it is deliberately not included here.
 */
class PaymentRefundedNotification extends Notification implements ShouldQueue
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
            ->subject("Payment {$this->payment->reference} refunded")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line('Your payment of ₦' . number_format((float) $this->payment->amount, 2) . ' for ' . $this->payment->payableLabel() . ' has been refunded.')
            ->line('Reference: ' . $this->payment->reference)
            ->line('The order has been closed as a result. If you have any questions about the refund, message your advisor or reply to this email.')
            ->action('View my orders', route('portal.services.index'));
    }

    public function toSms(mixed $notifiable): string
    {
        return "Payment {$this->payment->reference} of ₦" . number_format((float) $this->payment->amount, 2) . ' has been refunded.';
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'payment_refunded',
            'payment_id' => $this->payment->id,
            'reference' => $this->payment->reference,
            'amount' => $this->payment->amount,
            'payable_label' => $this->payment->payableLabel(),
        ];
    }
}
