<?php

namespace App\Notifications;

use App\Models\GuestConversation;
use App\Notifications\Channels\SmsChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

class GuestMessageReceivedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public GuestConversation $conversation,
        public string $preview,
    ) {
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
            ->subject("New message from {$this->conversation->name}")
            ->greeting('Hi ' . ($notifiable->name ?? 'there') . ',')
            ->line("{$this->conversation->name} sent a new message: \"" . Str::limit($this->preview, 200) . '"')
            ->action('Reply', url("/guest-conversations/{$this->conversation->id}"));
    }

    public function toSms(mixed $notifiable): string
    {
        return "New chat message from {$this->conversation->name}: " . Str::limit($this->preview, 80);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'guest_message_received',
            'conversation_id' => $this->conversation->id,
            'name' => $this->conversation->name,
            'preview' => Str::limit($this->preview, 140),
        ];
    }
}