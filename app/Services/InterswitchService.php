<?php

namespace App\Services;

use App\Contracts\CacNameSearchProvider;
use App\Services\Concerns\CapturesApiResponse;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class InterswitchService implements CacNameSearchProvider
{
    use CapturesApiResponse;

    /**
     * Hosts per environment. Sandbox serves Passport and the API from the
     * same host; production splits them (Passport vs the Marketplace
     * routing gateway). Each environment also has its own client id/secret.
     */
    private const ENVIRONMENTS = [
        'sandbox' => [
            'passport' => 'https://sandbox.interswitchng.com',
            'api' => 'https://sandbox.interswitchng.com',
        ],
        'production' => [
            'passport' => 'https://passport.interswitchng.com',
            'api' => 'https://api-marketplace-routing.interswitchng.com/marketplace-routing',
        ],
    ];

    private const COMPANY_NAME_KEYS = ['companyName', 'company_name', 'CompanyName', 'approvedName', 'approved_name', 'name'];

    private const WRAPPER_KEYS = ['data', 'Data', 'companies', 'results', 'items', 'ResponseBody', 'response', 'content'];

    private string $environment;
    private string $passportBaseUrl;
    private string $baseUrl;
    private string $clientId;
    private string $clientSecret;
    private string $cacSearchPath;
    private string $method;
    private string $param;

    public function __construct()
    {
        $env = strtolower((string) config('services.interswitch.environment', 'sandbox'));
        $this->environment = array_key_exists($env, self::ENVIRONMENTS) ? $env : 'sandbox';

        $hosts = self::ENVIRONMENTS[$this->environment];

        $this->passportBaseUrl = rtrim(config('services.interswitch.passport_base_url') ?: $hosts['passport'], '/');
        $this->baseUrl = rtrim(config('services.interswitch.base_url') ?: $hosts['api'], '/');
        $this->clientId = (string) config('services.interswitch.client_id');
        $this->clientSecret = (string) config('services.interswitch.client_secret');
        $this->cacSearchPath = '/'.ltrim((string) config('services.interswitch.cac_search_path', '/api/v1/cacs/companysearch'), '/');
        $this->method = strtoupper((string) config('services.interswitch.cac_search_method', 'GET')) === 'POST' ? 'POST' : 'GET';
        $this->param = (string) (config('services.interswitch.cac_search_param') ?: 'companyName');
    }

    /**
     * Checks CAC business-name availability via Interswitch's CAC API
     * (API Marketplace).
     *
     * There is no dedicated "is this name free" endpoint, so this uses the
     * company-search-by-name lookup and treats a normalized exact match
     * against a returned company name as "taken".
     *
     * Safety rule: "available" is only ever returned when the provider
     * positively said there were no matches (an empty result list, or an
     * explicit not-found response). Anything we can't interpret (wrong
     * path, auth failure, unknown payload shape, outage) returns null so
     * it's recorded as a failed search instead of telling a customer a
     * taken name is free.
     *
     * Returns ['available' => bool, 'similar' => string[]] or null.
     */
    public function checkName(string $name, string $entityType): ?array
    {
        if ($this->clientId === '' || $this->clientSecret === '') {
            Log::warning('Interswitch CAC name search skipped: INTERSWITCH_CLIENT_ID / INTERSWITCH_CLIENT_SECRET not set');

            return null;
        }

        try {
            $response = $this->search($name, $this->token());

            // A cached token can be revoked/expired early. Refresh once
            // and retry once so the customer doesn't see a failure.
            if ($response?->status() === 401) {
                Cache::forget($this->tokenCacheKey());
                $response = $this->search($name, $this->token());
            }
        } catch (ConnectionException $e) {
            Log::warning('Interswitch CAC name search connection error', ['message' => $e->getMessage()]);

            return null;
        }

        $this->captureApiResponse($response);

        if ($response === null) {
            return null;
        }

        if (! $response->successful()) {
            if ($this->looksLikeNoMatch($response)) {
                return ['available' => true, 'similar' => []];
            }

            Log::warning('Interswitch CAC name search failed', [
                'status' => $response->status(),
                'path' => $this->cacSearchPath,
                'body' => $response->body(),
            ]);

            return null;
        }

        $payload = $response->json();

        if (! is_array($payload)) {
            Log::warning('Interswitch CAC name search returned an unexpected payload', ['body' => $response->body()]);

            return null;
        }

        // Some Interswitch APIs return HTTP 200 with a failure flag.
        $flag = $payload['success'] ?? $payload['status'] ?? null;
        if ($flag === false) {
            if ($this->looksLikeNoMatch($response)) {
                return ['available' => true, 'similar' => []];
            }

            Log::warning('Interswitch CAC name search reported failure', ['body' => $response->body()]);

            return null;
        }

        $companies = $this->extractCompanies($payload);

        if ($companies === null) {
            Log::warning('Interswitch CAC name search payload shape not recognised — check the response against your Marketplace docs', [
                'body' => $response->body(),
            ]);

            return null;
        }

        $matches = array_values(array_unique(array_filter(array_map(
            fn ($company) => is_array($company) ? $this->companyName($company) : null,
            $companies
        ))));

        $target = $this->normalize($name);
        $exactMatch = collect($matches)->contains(fn (string $match) => $this->normalize($match) === $target);

        return [
            'available' => ! $exactMatch,
            'similar' => array_values(array_filter($matches, fn (string $match) => $this->normalize($match) !== $target)),
        ];
    }

    private function search(string $name, ?string $token): ?Response
    {
        if ($token === null) {
            return null;
        }

        $request = Http::withToken($token)->acceptJson()->timeout(15);
        $url = $this->baseUrl.$this->cacSearchPath;

        return $this->method === 'POST'
            ? $request->asJson()->post($url, [$this->param => $name])
            : $request->get($url, [$this->param => $name]);
    }

    /**
     * Pulls the list of company records out of whatever envelope the API
     * uses. Returns null when the shape is unrecognised (never an empty
     * list), so an unknown shape can't be mistaken for "no matches".
     */
    private function extractCompanies(array $payload): ?array
    {
        if (array_is_list($payload)) {
            return $payload;
        }

        if ($this->companyName($payload) !== null) {
            return [$payload];
        }

        foreach (self::WRAPPER_KEYS as $key) {
            if (array_key_exists($key, $payload) && is_array($payload[$key])) {
                return $this->extractCompanies($payload[$key]);
            }
        }

        return null;
    }

    private function companyName(array $company): ?string
    {
        foreach (self::COMPANY_NAME_KEYS as $key) {
            if (isset($company[$key]) && is_string($company[$key]) && trim($company[$key]) !== '') {
                return $company[$key];
            }
        }

        return null;
    }

    /**
     * Registry lookups commonly answer "no such company" with a 4xx
     * (404/412/422) instead of an empty list. Only trust that when the
     * body says so in words — a bare 404 more likely means a wrong path.
     */
    private function looksLikeNoMatch(Response $response): bool
    {
        if (! in_array($response->status(), [200, 400, 404, 412, 422], true)) {
            return false;
        }

        return (bool) preg_match(
            '/not\s+found|no\s+(record|records|match|matches|result|results|company|companies|business|data)\b|does\s+not\s+exist|zero\s+results/i',
            $response->body()
        );
    }

    private function normalize(string $value): string
    {
        return Str::of($value)
            ->lower()
            ->replace('&', ' and ')
            ->replaceMatches('/[^a-z0-9\s]/', '')
            ->squish()
            ->toString();
    }

    /**
     * Passport bearer token via client_credentials, cached for the
     * token's own `expires_in` (minus a safety margin) rather than an
     * assumed lifetime — Interswitch's marketplace tokens are issued
     * with ~12h (43,199s) lifetimes, not 24h.
     */
    private function token(): ?string
    {
        $cacheKey = $this->tokenCacheKey();
        $cached = Cache::get($cacheKey);

        if (is_string($cached) && $cached !== '') {
            return $cached;
        }

        $response = Http::asForm()
            ->withBasicAuth($this->clientId, $this->clientSecret)
            ->timeout(15)
            ->post("{$this->passportBaseUrl}/passport/oauth/token", [
                'grant_type' => 'client_credentials',
            ]);

        if (! $response->successful()) {
            Log::warning('Interswitch Passport token request failed', [
                'environment' => $this->environment,
                'status' => $response->status(),
                'body' => $response->body(),
            ]);

            return null;
        }

        $token = $response->json('access_token');

        if (! is_string($token) || $token === '') {
            Log::warning('Interswitch Passport token response had no access_token', ['environment' => $this->environment]);

            return null;
        }

        $expiresIn = (int) $response->json('expires_in');
        $ttl = $expiresIn > 0 ? max(60, $expiresIn - 300) : 3600;

        Cache::put($cacheKey, $token, now()->addSeconds($ttl));

        return $token;
    }

    private function tokenCacheKey(): string
    {
        return 'interswitch:passport-token:'.$this->environment.':'.md5($this->clientId);
    }
}
