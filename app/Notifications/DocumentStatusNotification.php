<?php

namespace App\Notifications;

use App\Models\Document;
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

        return $mail->action('View document', url("/documents/{$this->document->id}"));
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
        ];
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