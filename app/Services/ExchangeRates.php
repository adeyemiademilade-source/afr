<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Naira -> other-currency rates for DISPLAY only (see config/currency.php).
 *
 * Fetched at most every few hours and cached. If the feed is down we keep
 * serving the last rates that worked; if there never were any, rate() returns
 * null and the site simply shows naira rather than a made-up number.
 */
class ExchangeRates
{
    private const CACHE_KEY = 'fx:ngn';

    private const LAST_GOOD_KEY = 'fx:ngn:last-good';

    /** Units of $code per 1 NGN, or null when unknown. */
    public function rate(string $code): ?float
    {
        $rate = $this->all()[strtoupper($code)] ?? null;

        return is_numeric($rate) && (float) $rate > 0 ? (float) $rate : null;
    }

    /** @return array<string, float|int> */
    private function all(): array
    {
        $cached = Cache::get(self::CACHE_KEY);

        if (is_array($cached)) {
            return $cached;
        }

        $fetched = $this->fetch();

        if ($fetched !== null) {
            Cache::put(self::CACHE_KEY, $fetched, now()->addHours((int) config('currency.rates_ttl_hours', 12)));
            Cache::forever(self::LAST_GOOD_KEY, $fetched);

            return $fetched;
        }

        // Feed unavailable: reuse the last good rates, and don't hammer the
        // feed again for a few minutes.
        $stale = Cache::get(self::LAST_GOOD_KEY, []);
        Cache::put(self::CACHE_KEY, $stale, now()->addMinutes(5));

        return $stale;
    }

    /** @return array<string, float|int>|null */
    private function fetch(): ?array
    {
        try {
            $response = Http::timeout(3)->get(config('currency.rates_url'));

            if (! $response->ok() || $response->json('result') === 'error') {
                return null;
            }

            $rates = $response->json('rates');

            return is_array($rates) && $rates !== [] ? $rates : null;
        } catch (\Throwable $e) {
            Log::warning('Exchange rate fetch failed', ['error' => $e->getMessage()]);

            return null;
        }
    }
}
