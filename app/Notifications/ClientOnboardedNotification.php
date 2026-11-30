<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Welcome email for a client an admin onboarded by hand (Admin > Clients >
 * Add new client): tells them the account exists, how to sign in, and that
 * they can change the password whenever they like from the client portal.
 *
 * Deliberately NOT queued. It carries the temporary password, and a queued
 * notification is serialised — plaintext included — into the jobs table
 * until the worker picks it up. It is sent with notifyNow() instead, and the
 * in-app copy (toArray) never contains the password.
 */
class ClientOnboardedNotification extends Notification
{
    public function __construct(public string $temporaryPassword)
    {
    }

    /**
     * @return array<int, string>
     */
    public function via(mixed $notifiable): array
    {
        return ['mail', 'database'];
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $app = config('app.name');
        $supportEmail = config('company.invoice.email');

        $mail = (new MailMessage)
            ->subject("Welcome to {$app} — your client account is ready")
            ->greeting('Hi '.($notifiable->name ?: 'there').',')
            ->line("Our team has set up a client account for you on {$app}. You can sign in with the details below.")
            ->line('**Email:** '.$notifiable->email)
            ->line('**Temporary password:** '.$this->temporaryPassword)
            ->action('Sign in to your client portal', route('login'))
            ->line('You can change this password at any time from your client portal: open **Settings → Security** and choose a new one. We recommend doing it the first time you sign in.')
            ->line('Your orders, invoices and payment receipts will appear in your portal as our team adds them, and you will also be emailed about each one.');

        if (filled($supportEmail)) {
            $mail->line("If you were not expecting this email, please contact us at {$supportEmail}.");
        }

        return $mail;
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'client_onboarded',
            'message' => 'Your client account has been set up. You can change your password any time under Settings → Security.',
            'url' => route('security.edit'),
        ];
    }
}
