<?php

namespace App\Services;

use App\Contracts\DomainNameSearchProvider;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class NamecheapService implements DomainNameSearchProvider
{
    private string $baseUrl;
    private string $apiUser;
    private string $apiKey;
    private string $username;
    private string $clientIp;

    public function __construct()
    {
        // Namecheap uses entirely separate hosts for sandbox vs production
        // (unlike Prembly, where the key alone determines the environment).
        $sandbox = (bool) config('services.namecheap.sandbox', true);
        $this->baseUrl = $sandbox
            ? 'https://api.sandbox.namecheap.com/xml.response'
            : 'https://api.namecheap.com/xml.response';

        $this->apiUser = (string) config('services.namecheap.api_user');
        $this->apiKey = (string) config('services.namecheap.api_key');
        // Namecheap's API treats ApiUser and UserName as separate fields,
        // but for a single-account integration like this one they're
        // always the same value — falls back to api_user if username
        // isn't set separately.
        $this->username = (string) config('services.namecheap.username', $this->apiUser);
        // Namecheap whitelists calling IPs per API key; a wrong/unset
        // ClientIp fails every request with "IP not whitelisted" regardless
        // of how correct the rest of the call is.
        $this->clientIp = (string) config('services.namecheap.client_ip');
    }

    /**
     * Checks domain-name availability via namecheap.domains.check.
     *
     * Namecheap's API is XML-in/XML-out over GET. A same-domain re-check
     * within Namecheap's own dedupe window can return a cached result —
     * that's fine here since callers (DomainNameSearchController) log
     * every call as its own domain_name_searches row regardless.
     *
     * Returns ['available' => bool, 'premium' => bool, 'price' => ?float]
     * on success, or null if the call failed outright (network error,
     * non-2xx, Namecheap-level "ERROR" status, or an unexpected payload
     * shape) — callers persist that as succeeded = false.
     */
    public function checkDomain(string $domain): ?array
    {
        try {
            $response = Http::timeout(15)->get($this->baseUrl, [
                'ApiUser' => $this->apiUser,
                'ApiKey' => $this->apiKey,
                'UserName' => $this->username,
                'ClientIp' => $this->clientIp,
                'Command' => 'namecheap.domains.check',
                'DomainList' => $domain,
            ]);

            if (! $response->successful()) {
                Log::warning('Namecheap domain search failed', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);

                return null;
            }

            $xml = @simplexml_load_string($response->body());

            if ($xml === false) {
                Log::warning('Namecheap domain search returned unparseable XML', [
                    'body' => $response->body(),
                ]);

                return null;
            }

            $status = (string) ($xml['Status'] ?? '');

            if ($status !== 'OK') {
                Log::warning('Namecheap domain search returned an error status', [
                    'status' => $status,
                    'errors' => isset($xml->Errors) ? (string) $xml->Errors->asXML() : null,
                ]);

                return null;
            }

            $result = $xml->CommandResponse->DomainCheckResult ?? null;

            if ($result === null) {
                Log::warning('Namecheap domain search returned no DomainCheckResult', [
                    'body' => $response->body(),
                ]);

                return null;
            }

            $available = filter_var((string) ($result['Available'] ?? 'false'), FILTER_VALIDATE_BOOLEAN);
            $premium = filter_var((string) ($result['IsPremiumName'] ?? 'false'), FILTER_VALIDATE_BOOLEAN);
            $price = $premium ? (float) ($result['PremiumRegistrationPrice'] ?? 0) : null;

            return [
                'available' => $available,
                'premium' => $premium,
                'price' => $price,
                'provider' => 'namecheap',
            ];
        } catch (ConnectionException $e) {
            Log::warning('Namecheap domain search connection error', ['message' => $e->getMessage()]);

            return null;
        }
    }

    /**
     * Namecheap's catalog doesn't include .ng-family TLDs (.ng, .com.ng,
     * .org.ng, etc) — those are only sold in Nigeria through local
     * registrars like SmartWeb. Every other TLD Namecheap could plausibly
     * carry is left to their own domains.check response (a truly
     * unsupported TLD just comes back "not available" from them, which is
     * an acceptable degradation for the rare case).
     */
    public function supports(string $domain): bool
    {
        return ! Str::endsWith(strtolower($domain), '.ng');
    }
}
