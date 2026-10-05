<?php

namespace App\Notifications;

use App\Models\Engagement;
use App\Models\ServiceOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Tells a client their advisor needs more documents: either one specific
 * request ("a proof of address") or a raised "documents required" count on a
 * filing. Before this, changing what was needed told the client nothing — they
 * only found out by opening the order.
 */
class DocumentsRequestedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public Engagement|ServiceOrder $target,
        public string $headline,
        public ?string $note = null,
    ) {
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
        $mail = (new MailMessage)
            ->subject("Documents needed for {$this->target->reference}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line($this->headline);

        if ($this->note) {
            $mail->line($this->note);
        }

        return $mail->action('Upload documents', $this->url());
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'documents_requested',
            'reference' => $this->target->reference,
            'headline' => $this->headline,
            'note' => $this->note,
            'url' => $this->url(),
        ];
    }

    /** Client-side page for the case or order (see routes/client.php). */
    private function url(): string
    {
        if ($this->target instanceof Engagement) {
            return url("/portal/business-registration/{$this->target->id}");
        }

        return $this->target->engagement_id
            ? url("/portal/business-registration/{$this->target->engagement_id}")
            : url("/portal/services/orders/{$this->target->id}");
    }
}
