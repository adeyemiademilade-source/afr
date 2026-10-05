<?php

namespace App\Events;

use App\Models\VendorMessage;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Queue\SerializesModels;

class VendorMessageSent implements ShouldBroadcastNow
{
    use SerializesModels;

    public function __construct(public VendorMessage $message) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('chat.vendor.'.$this->message->vendor_id)];
    }

    public function broadcastWith(): array
    {
        return [
            'id' => $this->message->id,
            'body' => $this->message->body,
            'sender_id' => $this->message->sender_id,
            'sender_name' => $this->message->sender->name,
            'created_at' => $this->message->created_at->toIso8601String(),
        ];
    }
}
