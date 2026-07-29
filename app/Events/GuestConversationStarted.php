<?php

namespace App\Events;

use App\Models\GuestConversation;
use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Queue\SerializesModels;

class GuestConversationStarted implements ShouldBroadcastNow
{
    use SerializesModels;

    public function __construct(public GuestConversation $conversation) {}

    public function broadcastOn(): array
    {
        return [new Channel('guest-chat-queue')];
    }

    public function broadcastWith(): array
    {
        return [
            'id' => $this->conversation->id,
            'name' => $this->conversation->name,
            'created_at' => $this->conversation->created_at->toIso8601String(),
        ];
    }
}