<?php

namespace App\Notifications;

use App\Models\QuoteInvoice;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to the person who asked for a quote once staff have raised an
 * invoice for it. The recipient may not have an account yet, so this is
 * also sent on-demand to a bare email address (see QuoteInvoice::send());
 * only a real user gets the in-app copy.
 */
class QuoteInvoiceIssuedNotification extends Notification implements ShouldQueue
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
        return $notifiable instanceof AnonymousNotifiable ? ['mail'] : ['mail', 'database'];
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $invoice = $this->invoice;

        $mail = (new MailMessage)
            ->subject("Your invoice {$invoice->reference} from ".config('app.name'))
            ->greeting('Hi '.($invoice->name ?: 'there').',')
            ->line('Thank you for your quote request. We have prepared an invoice for the services below.');

        foreach ($invoice->lines as $line) {
            $mail->line('• '.$line['name'].' — ₦'.number_format((float) $line['amount'], 2));
        }

        $mail->line('Total: ₦'.number_format((float) $invoice->total, 2));

        if ($invoice->expires_at) {
            $mail->line('This invoice is valid until '.$invoice->expires_at->format('j F Y').'.');
        }

        if (filled($invoice->notes)) {
            $mail->line('Note from our team: '.$invoice->notes);
        }

        return $mail
            ->action('View invoice & pay', $invoice->url)
            ->line('You will be asked to log in, or create an account with this email address ('.$invoice->email.'), before paying. Once paid, your order appears under My Orders.');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'quote_invoice_issued',
            'quote_invoice_id' => $this->invoice->id,
            'reference' => $this->invoice->reference,
            'total' => (float) $this->invoice->total,
            'url' => $this->invoice->url,
        ];
    }
}
