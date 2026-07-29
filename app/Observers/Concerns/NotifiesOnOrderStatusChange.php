<?php

namespace App\Observers\Concerns;

use App\Notifications\OrderStatusChangedNotification;
use Illuminate\Database\Eloquent\Model;

trait NotifiesOnOrderStatusChange
{
    /**
     * Notify both the client and the assigned advisor when an order's
     * status changes. Safe to call unconditionally from `updated()` —
     * it no-ops if `status` wasn't part of this save.
     */
    protected function notifyStatusChange(Model $order, string $label): void
    {
        if (! $order->wasChanged('status')) {
            return;
        }

        $notification = new OrderStatusChangedNotification(
            order: $order,
            orderLabel: $label,
            previousStatus: (string) $order->getOriginal('status'),
            newStatus: (string) $order->status,
        );

        $order->client?->user?->notify($notification);
        $order->advisor?->user?->notify($notification);
    }
}