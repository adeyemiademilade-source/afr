<?php

namespace App\Notifications;

use App\Models\CacNameSearch;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to admins when a CAC name-search provider's prepaid wallet falls to
 * the low-balance threshold (or empties) — see App\Support\CacWallets. Once
 * per dip. Mail + database, like the other admin alerts.
 */
class ProviderWalletLowNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public string $provider,
        public float $balance,
        public float $threshold,
    ) {
    }

    /** @return array<int, string> */
    public function via(mixed $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $label = CacNameSearch::providerLabel($this->provider);

        return (new MailMessage)
            ->subject("{$label} wallet is ".($this->balance <= 0 ? 'empty' : 'running low'))
            ->greeting('Hi '.($notifiable->name ?? 'there').',')
            ->line("The {$label} wallet used for CAC name searches is down to ₦".number_format($this->balance, 2).'.')
            ->line('Searches on this provider may start failing once it runs out. Fund the wallet and record the top-up so the balance stays accurate.')
            ->action('Open CAC name searches', url('/admin/cac-name-searches'));
    }

    /** @return array<string, mixed> */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'cac_wallet_low',
            'provider' => $this->provider,
            'label' => CacNameSearch::providerLabel($this->provider),
            'balance' => $this->balance,
            'threshold' => $this->threshold,
            'url' => '/admin/cac-name-searches',
        ];
    }
}
