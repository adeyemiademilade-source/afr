<?php

namespace App\Observers;

use App\Models\Message;
use App\Notifications\ClientMessageReceivedNotification;
use App\Support\AdvisorClients;

/**
 * Tells the advisor a client wrote in the chat (Client\MessageController).
 * Until now a client message only showed as a live badge while the advisor
 * had the portal open — nothing persisted, nothing emailed.
 *
 * One notification per burst, not per message: if the client already has an
 * earlier unread message to the advisor from the last few hours, the advisor
 * was told about it then and the badge/inbox keeps the count — so a client
 * who sends five lines in a row produces one bell entry and at most one
 * email. Reading the chat (AdvisorChatController::show) marks messages read,
 * which starts a fresh burst. The email is left out when the advisor is
 * online (they're looking at the live badge).
 */
class MessageObserver
{
    /** An unread message older than this no longer counts as "already told". */
    private const BURST_HOURS = 6;

    /** Matches GuestChatController's "online" window for the advisor ping. */
    private const ONLINE_SECONDS = 45;

    public function created(Message $message): void
    {
        $client = $message->client;

        // Only the client's own messages — an advisor's reply (or an admin's)
        // doesn't notify anybody.
        if (! $client || ! $client->user_id || (int) $message->sender_id !== (int) $client->user_id) {
            return;
        }

        $advisor = AdvisorClients::chatAdvisorFor($client);
        $advisorUser = $advisor?->user;

        if (! $advisorUser) {
            return;
        }

        $alreadyTold = Message::query()
            ->where('client_id', $client->id)
            ->where('sender_id', $client->user_id)
            ->whereNull('read_at')
            ->where('id', '<', $message->id)
            ->where('created_at', '>', now()->subHours(self::BURST_HOURS))
            ->exists();

        if ($alreadyTold) {
            return;
        }

        $online = $advisor->last_seen_at && $advisor->last_seen_at->gt(now()->subSeconds(self::ONLINE_SECONDS));

        $advisorUser->notify(new ClientMessageReceivedNotification($client, $message->body, ! $online));
    }
}
