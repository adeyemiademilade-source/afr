<?php

namespace App\Services;

use App\Contracts\CacNameSearchProvider;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class InterswitchService implements CacNameSearchProvider
{
    private string $passportBaseUrl;
    private string $baseUrl;
    private string $clientId;
    private string $clientSecret;
    private string $cacSearchPath;

    public function __construct()
    {
        $this->passportBaseUrl = rtrim(config('services.interswitch.passport_base_url', 'https://passport.interswitchng.com'), '/');
        $this->baseUrl = rtrim(config('services.interswitch.base_url', 'https://api.interswitchng.com'), '/');
        $this->clientId = (string) config('services.interswitch.client_id');
        $this->clientSecret = (string) config('services.interswitch.client_secret');
        $this->cacSearchPath = '/'.ltrim(config('services.interswitch.cac_search_path', '/api/v1/cacs/companysearch'), '/');
    }

    /**
     * Checks CAC business-name availability via Interswitch's CAC API
     * (API Marketplace).
     *
     * Like Prembly and Mono, Interswitch doesn't expose a dedicated "is
     * this name free" endpoint — this uses their company-search-by-name
     * lookup and treats an exact (case-insensitive, whitespace-normalized)
     * match against the returned company name as "taken".
     *
     * Auth is OAuth2 client_credentials against Interswitch Passport
     * (shared across their whole API platform, not specific to CAC) — see
     * token(). The resulting bearer token is cached for slightly less
     * than its stated 86,400-second lifetime so this never has to
     * round-trip Passport on every search.
     *
     * Returns ['available' => bool, 'similar' => string[]] on a normal
     * response, or null if the call itself failed (auth failure, network
     * error, non-2xx, or an unexpected payload shape) — callers persist
     * that as succeeded = false rather than a false "taken" result.
     */
    public function checkName(string $name, string $entityType): ?array
    {
        $token = $this->token();

        if ($token === null) {
            return null;
        }

        try {
            $response = Http::withToken($token)
                ->acceptJson()
                ->timeout(15)
                ->get("{$this->baseUrl}{$this->cacSearchPath}", [
                    'searchText' => $name,
                    'companyName' => $name,
                ]);

            if ($response->status() === 401) {
                // The cached token may have been revoked/expired early on
                // Interswitch's side — drop it so the *next* search
                // requests a fresh one, rather than retrying inline and
                // risking a second bad token in a row.
                Cache::forget($this->tokenCacheKey());
                Log::warning('Interswitch CAC name search got a 401, cached token was dropped');

                return null;
            }

            if (! $response->successful()) {
                Log::warning('Interswitch CAC name search failed', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);

                return null;
            }

            $payload = $response->json();

            if (! is_array($payload)) {
                Log::warning('Interswitch CAC name search returned an unexpected payload', ['payload' => $payload]);

                return null;
            }

            // The Marketplace dashboard for this API doesn't publish a
            // fixed sample response, so this tolerates the handful of
            // shapes Interswitch uses elsewhere on their platform (a bare
            // list, or the results nested under a common wrapper key)
            // rather than assuming one exact structure. Confirm the real
            // shape against your own Marketplace subscription and adjust
            // if it doesn't match one of these.
            $companies = $payload['data']
                ?? $payload['Data']
                ?? $payload['companies']
                ?? $payload['ResponseBody']
                ?? (array_is_list($payload) ? $payload : []);

            $matches = array_values(array_filter(array_map(
                fn ($company) => is_array($company)
                    ? ($company['companyName'] ?? $company['name'] ?? $company['CompanyName'] ?? null)
                    : null,
                $companies
            )));

            $normalize = fn (string $value) => Str::of($value)->lower()->squish()->toString();
            $target = $normalize($name);

            $exactMatch = collect($matches)->contains(fn (string $matchName) => $normalize($matchName) === $target);

            return [
                'available' => ! $exactMatch,
                'similar' => array_values(array_diff($matches, [$name])),
            ];
        } catch (ConnectionException $e) {
            Log::warning('Interswitch CAC name search connection error', ['message' => $e->getMessage()]);

            return null;
        }
    }

    /**
     * Gets a Passport bearer token via client_credentials, caching it for
     * just under its stated 86,400-second lifetime so it's reused across
     * requests/workers instead of re-authenticating on every search.
     * Returns null (rather than throwing) on any auth failure so
     * checkName() can fail the same clean way it would for a provider
     * outage.
     */
    private function token(): ?string
    {
        $cacheKey = $this->tokenCacheKey();
        $cached = Cache::get($cacheKey);

        if (is_string($cached) && $cached !== '') {
            return $cached;
        }

        try {
            $response = Http::asForm()
                ->withBasicAuth($this->clientId, $this->clientSecret)
                ->timeout(15)
                ->post("{$this->passportBaseUrl}/passport/oauth/token", [
                    'grant_type' => 'client_credentials',
                ]);

            if (! $response->successful()) {
                Log::warning('Interswitch Passport token request failed', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);

                return null;
            }

            $token = $response->json('access_token');

            if (! is_string($token) || $token === '') {
                Log::warning('Interswitch Passport token response had no access_token', ['payload' => $response->json()]);

                return null;
            }

            Cache::put($cacheKey, $token, now()->addSeconds(85_500));

            return $token;
        } catch (ConnectionException $e) {
            Log::warning('Interswitch Passport token connection error', ['message' => $e->getMessage()]);

            return null;
        }
    }

    private function tokenCacheKey(): string
    {
        return 'interswitch:passport-token:'.md5($this->clientId);
    }
}
