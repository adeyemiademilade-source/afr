<?php

namespace App\Notifications;

use App\Models\VendorPayment;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Closes the loop back to the admin who recorded the payment — the
 * vendor either confirmed the money landed or raised an issue with it
 * (Admin\VendorPaymentController::confirm/dispute). One notification
 * covering both outcomes, since the admin cares about the same thing
 * either way: the payment's been answered.
 *
 * Mail/database only — no SMS. This is internal follow-up, not
 * something worth waking an admin's phone for.
 */
class VendorPaymentConfirmedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public VendorPayment $payment)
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
        $vendorName = $this->payment->vendor?->name ?? 'The vendor';
        $disputed = $this->payment->confirmation_status === 'disputed';

        $message = (new MailMessage)
            ->subject($disputed
                ? "Payment disputed: {$this->payment->reference}"
                : "Payment confirmed: {$this->payment->reference}")
            ->greeting('Hi '.($notifiable->name ?? 'there').',')
            ->line($disputed
                ? "{$vendorName} has raised an issue with payment {$this->payment->reference} (₦".number_format((float) $this->payment->amount, 2).').'
                : "{$vendorName} has confirmed receipt of payment {$this->payment->reference} (₦".number_format((float) $this->payment->amount, 2).').');

        if ($disputed && $this->payment->confirmation_notes) {
            $message->line("What they said: {$this->payment->confirmation_notes}");
        }

        if ($this->payment->vendor_id) {
            $message->action('View vendor', url("/admin/vendors/{$this->payment->vendor_id}"));
        }

        return $message;
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'vendor_payment_'.$this->payment->confirmation_status,
            'payment_id' => $this->payment->id,
            'vendor_id' => $this->payment->vendor_id,
            'reference' => $this->payment->reference,
            'amount' => (string) $this->payment->amount,
            'confirmation_notes' => $this->payment->confirmation_notes,
        ];
    }
}
