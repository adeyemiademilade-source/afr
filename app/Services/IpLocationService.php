<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Resolves a logged request IP to a human-readable "City, Country" string
 * for the admin domain-name-searches table — an admin scanning the log
 * for abuse/bot traffic cares where a search came from, not just the raw
 * address. Uses ipwho.is: free, keyless, HTTPS, no config needed (same
 * "no deploy/env setup" spirit as the rest of this module's settings).
 *
 * Results are cached per IP for 30 days — the same client IP shows up
 * repeatedly across searches, and city-level geolocation for a given IP
 * essentially never changes day to day, so there's no reason to re-hit
 * the API for a row the admin has already loaded before.
 */
class IpLocationService
{
    public function locate(?string $ip): ?string
    {
        if (empty($ip) || ! $this->isPubliclyRoutable($ip)) {
            return null;
        }

        return Cache::remember("ip-location:{$ip}", now()->addDays(30), function () use ($ip) {
            try {
                $response = Http::timeout(2)->get("https://ipwho.is/{$ip}");

                if (! $response->ok() || $response->json('success') === false) {
                    return null;
                }

                $city = $response->json('city');
                $country = $response->json('country');

                return collect([$city, $country])->filter()->implode(', ') ?: null;
            } catch (\Throwable $e) {
                // A slow/unreachable geolocation API should never break the
                // admin table itself — log and fall back to "no location"
                // for this row, same as a null ip_address already does.
                Log::warning('IP location lookup failed', ['ip' => $ip, 'error' => $e->getMessage()]);

                return null;
            }
        });
    }

    /**
     * Two-letter country code for an IP, used to pick the display currency.
     * Cached for 30 days; a failed lookup is remembered briefly so a slow or
     * unreachable API can't add its timeout to every page view.
     */
    public function countryCode(?string $ip): ?string
    {
        if (empty($ip) || ! $this->isPubliclyRoutable($ip)) {
            return null;
        }

        $key = "ip-country:{$ip}";
        $cached = Cache::get($key);

        if ($cached !== null) {
            return $cached === '' ? null : $cached;
        }

        try {
            $response = Http::timeout(2)->get("https://ipwho.is/{$ip}", ['fields' => 'success,country_code']);
            $code = $response->ok() && $response->json('success') !== false
                ? strtoupper((string) $response->json('country_code'))
                : '';
        } catch (\Throwable $e) {
            Log::warning('IP country lookup failed', ['ip' => $ip, 'error' => $e->getMessage()]);
            $code = '';
        }

        $code = preg_match('/^[A-Z]{2}$/', $code) ? $code : '';

        Cache::put($key, $code, $code === '' ? now()->addMinutes(10) : now()->addDays(30));

        return $code === '' ? null : $code;
    }

    /**
     * Loopback/private/reserved addresses (localhost, LAN, Docker
     * networks, etc.) have no meaningful geolocation and would just
     * waste an API call and cache slot on every local/dev search.
     */
    private function isPubliclyRoutable(string $ip): bool
    {
        return filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false;
    }
}
