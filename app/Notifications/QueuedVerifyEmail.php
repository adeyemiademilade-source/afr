<?php

namespace App\Notifications;

use Illuminate\Auth\Notifications\VerifyEmail as BaseVerifyEmail;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;

/**
 * Laravel's stock VerifyEmail notification is sent synchronously inline
 * with the request — so a transient mail failure (rate limit, provider
 * hiccup, etc.) throws straight through and 500s the registration/resend
 * request, even though the account itself was created fine. Queueing it
 * means that failure happens in a worker instead, with retries, and
 * never blocks the response the user actually sees.
 *
 * Wired up via User::sendEmailVerificationNotification() below.
 */
class QueuedVerifyEmail extends BaseVerifyEmail implements ShouldQueue
{
    use Queueable;

    /**
     * A few spaced-out retries gives a transient provider-side rate
     * limit (e.g. Mailtrap's "too many emails per second") room to
     * clear before we give up.
     */
    public $tries = 5;

    public function backoff(): array
    {
        return [10, 30, 60, 120];
    }
}