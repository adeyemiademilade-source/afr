<?php

namespace App\Notifications;

use App\Models\QuoteRequest;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to admin/staff the moment a guest submits the marketing site's
 * "Custom quote" form — mirrors VendorProfileSubmittedNotification's
 * reviewer-broadcast shape. Mail/database only, same reasoning as
 * VendorPaymentConfirmedNotification: worth a follow-up, not worth
 * waking anyone's phone over.
 */
class QuoteRequestSubmittedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public QuoteRequest $quoteRequest)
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
        $services = collect($this->quoteRequest->services)->implode(', ') ?: 'services not specified';

        return (new MailMessage)
            ->subject("New quote request: {$this->quoteRequest->reference}")
            ->greeting('Hi '.($notifiable->name ?? 'there').',')
            ->line("{$this->quoteRequest->name} requested a custom quote for: {$services}.")
            ->action('Review quote request', url('/admin/quote-requests'));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'quote_request_submitted',
            'quote_request_id' => $this->quoteRequest->id,
            'reference' => $this->quoteRequest->reference,
            'name' => $this->quoteRequest->name,
        ];
    }
}
