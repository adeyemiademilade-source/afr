<?php

namespace App\Observers;

use App\Models\Payment;
use App\Notifications\PaymentConfirmedNotification;

class PaymentObserver
{
    /**
     * Matches Payment's real status enum (pending/success/failed/refunded —
     * see PaymentController@store/@confirm).
     */
    protected const CONFIRMED_STATUSES = ['success'];

    public function created(Payment $payment): void
    {
        // Covers PaymentController@store, which can create a payment
        // already marked 'success' (e.g. cash recorded in person) —
        // that never fires `updated`, so it needs its own check.
        if (in_array($payment->status, self::CONFIRMED_STATUSES, true)) {
            $payment->client?->refreshLifetimeValue();
            $payment->client?->user?->notify(new PaymentConfirmedNotification($payment));
        }
    }

    public function updated(Payment $payment): void
    {
        if (! $payment->wasChanged('status')) {
            return;
        }

        // Money in (success) or back out (refunded) moves the client's
        // lifetime value either way.
        $payment->client?->refreshLifetimeValue();

        if (! in_array($payment->status, self::CONFIRMED_STATUSES, true)) {
            return;
        }

        $payment->client?->user?->notify(new PaymentConfirmedNotification($payment));
    }
}