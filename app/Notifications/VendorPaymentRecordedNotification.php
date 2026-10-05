<?php

namespace App\Notifications;

use App\Models\VendorPayment;
use App\Notifications\Channels\SmsChannel;
use App\Notifications\Concerns\DescribesJobAssignable;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Tells the vendor an admin has paid one of their invoices and that
 * there's a receipt waiting for them to confirm on the job's detail
 * page (Admin\VendorPaymentController::store/update).
 */
class VendorPaymentRecordedNotification extends Notification implements ShouldQueue
{
    use DescribesJobAssignable;
    use Queueable;

    public function __construct(public VendorPayment $payment)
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
            ->subject("Payment sent: {$this->amount()}")
            ->greeting('Hi '.($notifiable->name ?? 'there').',')
            ->line("We've recorded a payment of {$this->amount()} against {$this->label()}.")
            ->line('Please open the job and confirm you received it.')
            ->action('View my jobs', url('/admin/my-jobs'));
    }

    public function toSms(mixed $notifiable): string
    {
        return "Payment of {$this->amount()} sent for {$this->label()}. Please confirm receipt.";
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'vendor_payment_recorded',
            'payment_id' => $this->payment->id,
            'assignment_id' => $this->payment->job_assignment_id,
            'reference' => $this->payment->reference,
            'amount' => (string) $this->payment->amount,
            'label' => $this->label(),
        ];
    }

    private function label(): string
    {
        $assignment = $this->payment->jobAssignment;

        return $assignment ? $this->jobLabel($assignment) : 'your invoice';
    }

    private function amount(): string
    {
        return '₦'.number_format((float) $this->payment->amount, 2);
    }
}
