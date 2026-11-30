<?php

namespace App\Notifications;

use App\Models\Document;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use App\Notifications\Channels\SmsChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class DocumentStatusNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Document $document)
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
            ->subject("Document {$this->document->reference} {$this->statusVerb()}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("Your document \"{$this->document->original_filename}\" ({$this->document->reference}) has been {$this->statusVerb()}.");

        if ($this->document->status === 'rejected' && $this->document->rejection_reason) {
            $mail->line('Reason: ' . $this->document->rejection_reason);
        }

        return $mail->action('View your order', $this->url());
    }

    public function toSms(mixed $notifiable): string
    {
        return "Document {$this->document->reference} has been {$this->statusVerb()}.";
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'document_status_changed',
            'document_id' => $this->document->id,
            'reference' => $this->document->reference,
            'status' => $this->document->status,
            'rejection_reason' => $this->document->rejection_reason,
            'url' => $this->url(),
        ];
    }

    /**
     * The client's page for the order this document belongs to (see
     * routes/client.php). There is no standalone document page in the client
     * portal -- the old /documents/{id} link led nowhere -- so the document is
     * reached through its order, where the client sees its status and can
     * re-upload a rejected one. Same targets as DocumentsRequestedNotification.
     */
    private function url(): string
    {
        $order = $this->document->documentable;

        if ($order instanceof Engagement) {
            return url("/portal/business-registration/{$order->id}");
        }

        if ($order instanceof ServiceOrder) {
            return $order->engagement_id
                ? url("/portal/business-registration/{$order->engagement_id}")
                : url("/portal/services/orders/{$order->id}");
        }

        return url('/portal');
    }

    protected function statusVerb(): string
    {
        return match ($this->document->status) {
            'approved' => 'approved',
            'rejected' => 'rejected',
            default => 'updated to ' . $this->document->status,
        };
    }
}