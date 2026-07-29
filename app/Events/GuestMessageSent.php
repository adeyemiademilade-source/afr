<?php

namespace App\Events;

use App\Models\GuestMessage;
use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Queue\SerializesModels;

class GuestMessageSent implements ShouldBroadcastNow
{
    use SerializesModels;

    public function __construct(public GuestMessage $message) {}

    public function broadcastOn(): array
    {
        return [new Channel('guest-chat.' . $this->message->guest_conversation_id)];
    }

    public function broadcastWith(): array
    {
        return [
            'id' => $this->message->id,
            'body' => $this->message->body,
            'sender_type' => $this->message->sender_type,
            'sender_name' => $this->message->sender_type === 'advisor'
                ? $this->message->senderAdvisor?->user?->name
                : $this->message->conversation->name,
            'created_at' => $this->message->created_at->toIso8601String(),
        ];
    }
}