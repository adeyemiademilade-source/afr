<?php

namespace App\Support;

use App\Enums\UserRole;
use App\Models\Advisor;
use App\Models\Client;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Which clients an advisor is allowed to chat with — the single source of
 * truth for the Client Messages inbox, the chat show/store endpoints, the
 * floating inbox widget and the broadcast channel authorisation.
 *
 * An advisor can reach a client when ANY of these is true (same ways admin
 * hands work out — see AdvisorCases / ClientAdvisors):
 *   1. They are the client's primary advisor     -> clients.advisor_id
 *   2. They own one of the client's engagements  -> engagements.advisor_id
 *   3. They hold one of the client's service
 *      orders (inside an engagement or standalone) -> service_orders.advisor_id
 *
 * Previously only (1) was checked, so an advisor working a client's case
 * got a 403 from the "Message client" button on the case page.
 *
 * The conversation itself is still one thread per client (messages.client_id).
 */
class AdvisorClients
{
    private static function roleValue(object $user): ?string
    {
        return $user->role instanceof UserRole ? $user->role->value : $user->role;
    }

    public static function isAdmin(object $user): bool
    {
        return self::roleValue($user) === UserRole::Admin->value;
    }

    /** Clients this advisor may chat with. */
    public static function query(Advisor $advisor): Builder
    {
        return Client::query()->where(fn (Builder $q) => $q
            ->where('advisor_id', $advisor->id)
            ->orWhereHas('engagements', fn (Builder $e) => $e
                ->where('advisor_id', $advisor->id)
                ->orWhereHas('serviceOrders', fn (Builder $s) => $s->where('advisor_id', $advisor->id)))
            ->orWhereHas('serviceOrders', fn (Builder $s) => $s->where('advisor_id', $advisor->id)));
    }

    /**
     * The advisor a client's chat is addressed to: their primary advisor,
     * else whoever holds their most recent engagement / service order.
     * Lets a client message an advisor even when no primary advisor has
     * been set (the advisor side already allows this — see query()).
     */
    public static function chatAdvisorFor(Client $client): ?Advisor
    {
        if ($client->advisor) {
            return $client->advisor;
        }

        $advisorId = $client->engagements()->whereNotNull('advisor_id')->latest()->value('advisor_id')
            ?? $client->serviceOrders()->whereNotNull('advisor_id')->latest()->value('advisor_id');

        return $advisorId ? Advisor::find($advisorId) : null;
    }

    /** Admin may chat with anyone; an advisor only with their own clients. */
    public static function canChat(object $user, Client $client): bool
    {
        if (self::isAdmin($user)) {
            return true;
        }

        $advisor = $user->advisor ?? null;

        return $advisor !== null
            && self::query($advisor)->whereKey($client->getKey())->exists();
    }

    /**
     * Inbox rows: each reachable client with their latest message and how
     * many of the client's messages are still unread by this user.
     *
     * @return Collection<int, Client>
     */
    public static function inbox(object $user): Collection
    {
        $query = self::isAdmin($user)
            ? Client::query()
            : ($user->advisor ? self::query($user->advisor) : Client::query()->whereRaw('1 = 0'));

        $clients = $query
            ->with(['messages' => fn ($q) => $q->latest()->limit(1)])
            ->orderBy('name')
            ->get(['id', 'name', 'advisor_id']);

        $unread = \App\Models\Message::query()
            ->whereIn('client_id', $clients->pluck('id'))
            ->whereNull('read_at')
            ->where('sender_id', '!=', $user->id)
            ->selectRaw('client_id, count(*) as unread_count')
            ->groupBy('client_id')
            ->pluck('unread_count', 'client_id');

        return $clients->map(function (Client $client) use ($unread) {
            $client->latest_message = $client->messages->first();
            $client->unread_count = (int) $unread->get($client->id, 0);
            unset($client->messages);

            return $client;
        })->values();
    }
}
