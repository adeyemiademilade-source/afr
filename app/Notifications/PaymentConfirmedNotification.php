<?php

namespace App\Notifications;

use App\Models\Engagement;
use App\Models\Payment;
use App\Notifications\Channels\SmsChannel;
use App\Support\InvoicePdf;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Throwable;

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
        $mail = (new MailMessage)
            ->subject("Payment {$this->payment->reference} confirmed")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line('We\'ve confirmed your payment of ₦' . number_format((float) $this->payment->amount, 2) . ' for ' . $this->payment->payableLabel() . '.')
            ->line('Reference: ' . $this->payment->reference);

        if ($this->attachInvoice($mail)) {
            $mail->line('Your invoice is attached to this email as a PDF.');
        }

        // A cart order still needs its intake details before work can
        // start. Paystack clients are sent to that page right after paying;
        // a bank-transfer client is confirmed later by staff, so this email
        // is their way back to it.
        $payable = $this->payment->payable;

        if ($payable instanceof Engagement && $payable->needsIntake()) {
            return $mail
                ->line('One more step: tell us a few details so our team can get started.')
                ->action('Complete your details', route('portal.cart.intake', $payable))
                ->line('You can also download your invoice any time from My Orders.');
        }

        return $mail->action('View receipt', route('portal.payments.invoice.preview', $this->payment));
    }

    /**
     * Attaches the invoice PDF for a successful payment. Returns whether it was
     * attached: if the PDF can't be built the confirmation email still goes out
     * (the "View receipt" link and My Orders still work), and the error is
     * reported rather than failing the queued notification.
     */
    private function attachInvoice(MailMessage $mail): bool
    {
        if ($this->payment->status !== 'success') {
            return false;
        }

        try {
            $mail->attachData(
                InvoicePdf::output($this->payment),
                InvoicePdf::filename($this->payment),
                ['mime' => 'application/pdf'],
            );

            return true;
        } catch (Throwable $e) {
            report($e);

            return false;
        }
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