<?php

namespace App\Support;

use App\Services\ExchangeRates;
use App\Services\IpLocationService;
use Illuminate\Http\Request;

/**
 * Works out which currency prices are DISPLAYED in for a request:
 *   1. the visitor's explicit choice (switcher cookie), else
 *   2. the currency of the country their IP is in, else
 *   3. the base currency (naira).
 * Charges are always in the base currency — this only drives the labels.
 */
class DisplayCurrency
{
    public function __construct(
        private readonly ExchangeRates $rates,
        private readonly IpLocationService $geo,
    ) {}

    public static function base(): string
    {
        return strtoupper((string) config('currency.base', 'NGN'));
    }

    public function isSupported(?string $code): bool
    {
        return $code !== null && array_key_exists(strtoupper($code), config('currency.currencies', []));
    }

    /** Currency code for a country code (null = country unknown). */
    public function forCountry(?string $country): string
    {
        if (blank($country)) {
            return self::base();
        }

        return config('currency.countries.'.strtoupper($country), config('currency.fallback', 'USD'));
    }

    public function chosen(Request $request): ?string
    {
        $value = strtoupper((string) $request->cookie(config('currency.cookie')));

        return $this->isSupported($value) ? $value : null;
    }

    /**
     * Cloudflare's country header when the site sits behind it (free, no
     * lookup); otherwise a cached IP lookup.
     */
    public function countryOf(Request $request): ?string
    {
        $header = strtoupper((string) $request->header('CF-IPCountry'));

        if (preg_match('/^[A-Z]{2}$/', $header) && $header !== 'XX' && $header !== 'T1') {
            return $header;
        }

        return $this->geo->countryCode($request->ip());
    }

    /**
     * Shared Inertia prop. Admin screens stay in naira — staff reconcile
     * against what Paystack actually charged.
     *
     * @return array<string, mixed>
     */
    public function payload(Request $request): array
    {
        $base = self::base();
        $chosen = $this->chosen($request);
        $code = $base;

        if (! $request->is('admin', 'admin/*')) {
            $code = $chosen ?? $this->forCountry($this->countryOf($request));
        }

        $rate = $code === $base ? 1.0 : $this->rates->rate($code);

        if ($rate === null) {
            // No usable rate: show the real price instead of a guess.
            $code = $base;
            $rate = 1.0;
        }

        $currencies = config('currency.currencies');

        return [
            'base' => $base,
            'code' => $code,
            'rate' => $rate,
            'locale' => $currencies[$code]['locale'] ?? 'en-NG',
            'chosen' => $chosen !== null,
            'options' => collect($currencies)
                ->map(fn ($c, $k) => ['code' => $k, 'name' => $c['name']])
                ->values()
                ->all(),
        ];
    }
}
