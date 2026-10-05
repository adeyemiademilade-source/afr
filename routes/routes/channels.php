<?php

use Illuminate\Support\Facades\Broadcast;

use App\Models\Client;
use App\Models\Vendor;

Broadcast::channel('chat.client.{clientId}', function ($user, $clientId) {
    $client = Client::find($clientId);
    if (! $client) return false;

    return $user->id === $client->user_id
        || ($client->advisor && $user->id === $client->advisor->user_id);
});

// Vendor <-> admin/staff negotiation chat (see VendorMessageSent /
// Admin\VendorChatController). Either side of the thread may listen:
// admin/staff (any of them — this is a shared inbox, not scoped to one
// staff member) or the vendor's own linked login.
Broadcast::channel('chat.vendor.{vendorId}', function ($user, $vendorId) {
    $vendor = Vendor::find($vendorId);
    if (! $vendor) return false;

    return in_array($user->role, ['admin', 'staff'], true)
        || $user->id === $vendor->user_id;
});

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (int) $user->id === (int) $id;
});
