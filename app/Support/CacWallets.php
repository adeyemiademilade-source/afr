<?php

namespace App\Support;

use App\Enums\UserRole;
use App\Models\CacNameSearch;
use App\Models\CacNameSearchSetting;
use App\Models\CacProviderWalletEntry;
use App\Models\CacProviderWalletReconciliation;
use App\Models\KycVerification;
use App\Models\User;
use App\Notifications\ProviderWalletLowNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

/**
 * Prepaid wallet position of each CAC name-search provider, and the
 * low-balance alert.
 *
 * Balance = money recorded in (top-ups and corrections) minus the priced API
 * calls (cac_name_searches.cost) made since the provider's first entry —
 * earlier calls were paid from before the wallet was tracked.
 *
 * Alerting: when a tracked wallet falls to the threshold (the setting, or 0
 * when none is set) admins get ONE notification; it re-arms once the balance
 * is back above the threshold. sync() is called wherever the balance can
 * change: a search is logged, an entry/cost/price/threshold is edited.
 */
class CacWallets
{
    public const PROVIDERS = ['prembly', 'mono', 'interswitch', 'vas_premium'];

    /** @return array<string, mixed> */
    public static function forProvider(string $provider, ?float $threshold = null): array
    {
        $rows = CacProviderWalletEntry::query()->where('provider', $provider)->get();
        $since = $rows->sortBy('funded_at')->first()?->funded_at;
        $funded = round((float) $rows->sum('amount'), 2);
        $spent = 0.0;

        if ($since) {
            $from = $since->copy()->startOfDay();
            $spent = (float) CacNameSearch::where('provider', $provider)->where('created_at', '>=', $from)->sum('cost');

            // BVN / NIN lookups draw from the same prepaid wallet.
            if ($provider === self::kycProvider()) {
                $spent += (float) KycVerification::where('created_at', '>=', $from)->sum('cost');
            }

            $spent = round($spent, 2);
        }
        $balance = round($funded - $spent, 2);
        $tracking = $since !== null;

        return [
            'provider' => $provider,
            'tracking' => $tracking,
            'since' => $since?->toDateString(),
            'funded' => $funded,
            'spent' => $spent,
            'balance' => $balance,
            'low' => $tracking && $balance <= ($threshold ?? self::threshold()),
        ];
    }

    /** @return array<int, array<string, mixed>> */
    public static function all(): array
    {
        $threshold = self::threshold();

        return array_map(fn (string $p) => self::forProvider($p, $threshold), self::PROVIDERS);
    }

    /**
     * Compares the balance the provider's own dashboard shows right now with
     * what the books say, and keeps the result. With $adjust the difference
     * is posted as a correction entry so the books match the provider again.
     *
     * @return array{reconciliation: CacProviderWalletReconciliation, wallet: array<string, mixed>}|null  null when the wallet isn't tracked yet
     */
    public static function reconcile(string $provider, float $providerBalance, ?int $userId, bool $adjust, ?string $note = null): ?array
    {
        $wallet = self::forProvider($provider);

        if (! $wallet['tracking']) {
            return null;
        }

        $providerBalance = round($providerBalance, 2);
        $variance = round($wallet['balance'] - $providerBalance, 2);

        $reconciliation = DB::transaction(function () use ($provider, $wallet, $providerBalance, $variance, $userId, $adjust, $note) {
            $entry = null;

            if ($adjust && $variance !== 0.0) {
                $entry = CacProviderWalletEntry::create([
                    'provider' => $provider,
                    'type' => 'adjustment',
                    'amount' => -$variance,
                    'funded_at' => now()->toDateString(),
                    'note' => 'Reconciled to provider balance'.($note ? ": {$note}" : ''),
                    'recorded_by' => $userId,
                ]);
            }

            return CacProviderWalletReconciliation::create([
                'provider' => $provider,
                'ledger_balance' => $wallet['balance'],
                'provider_balance' => $providerBalance,
                'variance' => $variance,
                'adjustment_entry_id' => $entry?->id,
                'note' => $note,
                'recorded_by' => $userId,
            ]);
        });

        self::syncAll();

        return ['reconciliation' => $reconciliation, 'wallet' => self::forProvider($provider)];
    }

    /** The wallet BVN / NIN lookups draw from (admin setting, Interswitch by default). */
    public static function kycProvider(): string
    {
        return CacNameSearchSetting::current()->kycWalletProvider();
    }

    /** The balance at or below which a wallet counts as low (0 when none is configured). */
    public static function threshold(): float
    {
        return (float) (CacNameSearchSetting::current()->low_balance_threshold ?? 0);
    }

    public static function syncAll(): void
    {
        foreach (self::PROVIDERS as $provider) {
            self::sync($provider);
        }
    }

    /**
     * Sends the low-balance alert for a provider if it just became low, or
     * re-arms it if the balance recovered. Never throws — a notification
     * problem must not break a search or an admin save.
     */
    public static function sync(?string $provider): void
    {
        if (! in_array($provider, self::PROVIDERS, true)) {
            return;
        }

        try {
            DB::transaction(function () use ($provider) {
                // Locked so two searches landing together send one alert.
                $setting = CacNameSearchSetting::query()->lockForUpdate()->first() ?? CacNameSearchSetting::current();
                $threshold = (float) ($setting->low_balance_threshold ?? 0);
                $wallet = self::forProvider($provider, $threshold);
                $alerted = $setting->low_balance_alerted ?? [];

                if ($wallet['low'] && ! isset($alerted[$provider])) {
                    $admins = User::where('role', UserRole::Admin->value)->get();
                    Notification::send($admins, new ProviderWalletLowNotification($provider, $wallet['balance'], $threshold));
                    $alerted[$provider] = now()->toIso8601String();
                } elseif (! $wallet['low'] && isset($alerted[$provider])) {
                    unset($alerted[$provider]);
                } else {
                    return;
                }

                $setting->update(['low_balance_alerted' => $alerted ?: null]);
            });
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
