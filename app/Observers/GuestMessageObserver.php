<?php

namespace App\Observers;

use App\Models\GuestMessage;
use App\Notifications\GuestMessageReceivedNotification;

class GuestMessageObserver
{
    public function created(GuestMessage $message): void
    {
        // Only notify on messages from the guest — no need to notify
        // an advisor about their own reply.
        if ($message->sender_type !== 'guest') {
            return;
        }

        $conversation = $message->conversation;

        if (! $conversation) {
            return;
        }

        $conversation->loadMissing('claimedBy.user');

        if ($advisorUser = $conversation->claimedBy?->user) {
            $advisorUser->notify(new GuestMessageReceivedNotification($conversation, $message->body));
        }
    }
}