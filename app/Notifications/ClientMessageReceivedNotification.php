<?php

namespace App\Notifications;

use App\Models\Client;
use App\Support\AdvisorLinks;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

/**
 * A client wrote in the advisor chat. Before this, the only signal was a live
 * badge that exists while the advisor has the portal open.
 *
 * MessageObserver sends ONE of these per burst of unread client messages (not
 * one per message), and only adds the email when the advisor isn't online —
 * someone with the portal open already sees the live badge, and an email on
 * top would just be noise.
 */
class ClientMessageReceivedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public Client $client,
        public string $preview,
        public bool $sendMail,
    ) {
    }

    /**
     * @return array<int, string>
     */
    public function via(mixed $notifiable): array
    {
        return $this->sendMail ? ['database', 'mail'] : ['database'];
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("New message from {$this->client->name}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("{$this->client->name} sent you a message: \"" . Str::limit($this->preview, 200) . '"')
            ->action('Reply', AdvisorLinks::chat($notifiable, $this->client));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'client_message_received',
            'client_id' => $this->client->id,
            'name' => $this->client->name,
            'preview' => Str::limit($this->preview, 140),
            'url' => AdvisorLinks::chat($notifiable, $this->client),
        ];
    }
}
