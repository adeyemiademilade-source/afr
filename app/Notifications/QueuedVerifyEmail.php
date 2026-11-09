<?php

namespace App\Notifications;

use Illuminate\Auth\Notifications\VerifyEmail as BaseVerifyEmail;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\URL;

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

    /**
     * Point the emailed link at verification.link (no 'auth' middleware)
     * instead of Fortify's verification.verify, so clicking it verifies
     * the account even when the visitor has no session — see
     * Auth\VerifyEmailLinkController.
     */
    protected function verificationUrl($notifiable): string
    {
        return URL::temporarySignedRoute(
            'verification.link',
            Carbon::now()->addMinutes((int) config('auth.verification.expire', 60)),
            [
                'id' => $notifiable->getKey(),
                'hash' => sha1($notifiable->getEmailForVerification()),
            ]
        );
    }
}
