<?php

namespace App\Notifications;

use App\Models\QuoteInvoice;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to admin/staff when a quote invoice they raised gets paid — mail and
 * in-app, same shape as QuoteRequestSubmittedNotification.
 */
class QuoteInvoicePaidNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public QuoteInvoice $invoice)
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
            ->subject("Invoice paid: {$this->invoice->reference}")
            ->greeting('Hi '.($notifiable->name ?? 'there').',')
            ->line("{$this->invoice->name} paid invoice {$this->invoice->reference} (₦".number_format((float) $this->invoice->total, 2).').')
            ->line('The services are now orders in progress.')
            ->action('Open quote requests', url('/admin/quote-requests'));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'quote_invoice_paid',
            'quote_invoice_id' => $this->invoice->id,
            'reference' => $this->invoice->reference,
            'name' => $this->invoice->name,
            'total' => (float) $this->invoice->total,
        ];
    }
}
