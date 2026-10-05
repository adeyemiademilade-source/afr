<?php

namespace App\Notifications;

use App\Models\Document;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use App\Support\AdvisorLinks;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * A client uploaded a document, or replaced one that had been rejected, on
 * work this advisor holds — it's now waiting for their review. DocumentObserver
 * decides who gets it (and throttles bursts); the existing
 * DocumentStatusNotification still goes the other way, to the client.
 */
class ClientDocumentReceivedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    /** @param  string  $event  'uploaded' | 'replaced' */
    public function __construct(public Document $document, public string $event)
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
        $client = $this->document->client?->name ?? 'A client';

        return (new MailMessage)
            ->subject("{$client} {$this->event} a document: {$this->document->reference}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("{$client} {$this->event} \"{$this->document->original_filename}\" on {$this->targetLabel()}. It's waiting for your review.")
            ->action('Review document', $this->url($notifiable));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'client_document_received',
            'event' => $this->event,
            'document_id' => $this->document->id,
            'reference' => $this->document->reference,
            'filename' => $this->document->original_filename,
            'client' => $this->document->client?->name,
            'target' => $this->targetLabel(),
            'url' => $this->url($notifiable),
        ];
    }

    private function targetLabel(): string
    {
        $target = $this->document->documentable;

        return $target ? "{$target->reference}" : 'a case';
    }

    private function url(mixed $notifiable): string
    {
        $target = $this->document->documentable;

        return match (true) {
            $target instanceof Engagement => AdvisorLinks::engagement($notifiable, $target),
            $target instanceof ServiceOrder => AdvisorLinks::order($notifiable, $target),
            default => url('/admin/my-cases'),
        };
    }
}
