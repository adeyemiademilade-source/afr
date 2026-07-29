<?php

use Illuminate\Support\Facades\Broadcast;

use App\Models\Client;

Broadcast::channel('chat.client.{clientId}', function ($user, $clientId) {
    $client = Client::find($clientId);
    if (! $client) return false;

    return $user->id === $client->user_id
        || ($client->advisor && $user->id === $client->advisor->user_id);
});

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (int) $user->id === (int) $id;
});
