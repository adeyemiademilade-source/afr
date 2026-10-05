<?php

namespace App\Services;

use App\Contracts\DomainNameSearchProvider;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

/**
 * Domain-availability check for .ng-family domains (.ng, .com.ng, .org.ng,
 * .net.ng, .edu.ng, .gov.ng, .mil.ng, .name.ng, .sch.ng, .mobi.ng, and the
 * state-level *.gov.ng variants) — the TLDs SmartWeb resells that
 * Namecheap doesn't carry at all.
 *
 * SmartWeb's own public "Domains Reseller API" (domainsResellerAPI/api.php)
 * only exposes account-management actions once you already own a domain —
 * RegisterDomain, TransferDomain, RenewDomain, SaveContactDetails, and so
 * on. It has no documented "check availability" action, because the .ng
 * registry (NiRA) doesn't offer a JSON/REST lookup at all — availability is
 * answered with a plain WHOIS query. This mirrors exactly how SmartWeb's
 * own WHMCS registrar module resolves .ng availability: WHMCS's
 * resources/domains/whois.json config for these TLDs points at
 * "socket://whois.nic.net.ng" and treats the literal string "No Object
 * Found" in the response as the "available" signal — see
 * config('services.smartweb').
 *
 * Raw WHOIS (port 43) is tried first since it's free and needs no API
 * key, but many shared hosts block outbound port 43 entirely. When the
 * socket call fails for any reason (blocked port, timeout, NiRA outage),
 * this falls through to an HTTPS-based WHOIS API (WhoisXML API by
 * default — see whois_api_* in config('services.smartweb')) so a hosting
 * firewall doesn't take the whole .ng search path down. The fallback is
 * skipped automatically if whois_api_key isn't configured, so this is a
 * no-op change until you opt in.
 *
 * If SmartWeb later publishes a real HTTP check-availability endpoint,
 * this fallback can simply be pointed at it instead.
 */
class SmartWebService implements DomainNameSearchProvider
{
    private string $whoisHost;
    private int $whoisPort;
    private int $timeout;
    private string $notFoundNeedle;
    private string $whoisApiUrl;
    private ?string $whoisApiKey;
    private int $whoisApiTimeout;

    public function __construct()
    {
        $this->whoisHost = (string) config('services.smartweb.whois_host', 'whois.nic.net.ng');
        $this->whoisPort = (int) config('services.smartweb.whois_port', 43);
        $this->timeout = (int) config('services.smartweb.timeout', 10);
        $this->notFoundNeedle = (string) config('services.smartweb.not_found_needle', 'No Object Found');

        $this->whoisApiUrl = (string) config('services.smartweb.whois_api_url', 'https://www.whoisxmlapi.com/whoisserver/WhoisService');
        $this->whoisApiKey = config('services.smartweb.whois_api_key') ?: null;
        $this->whoisApiTimeout = (int) config('services.smartweb.whois_api_timeout', 8);
    }

    /**
     * Returns ['available' => bool, 'premium' => false, 'price' => null,
     * 'provider' => 'smartweb'] on a normal response, or null if the WHOIS
     * call itself failed or came back in a shape we can't confidently
     * read — never guesses "taken" or "available" from an ambiguous
     * response. Premium pricing isn't a WHOIS concept, so premium is
     * always false and price always null here; SmartWeb's own package
     * pricing (not this check) is what determines the ₦ price shown.
     */
    public function checkDomain(string $domain): ?array
    {
        if (! $this->supports($domain)) {
            Log::warning('SmartWebService asked to check a non-.ng domain', ['domain' => $domain]);

            return null;
        }

        $result = $this->checkViaRawWhois($domain);

        if ($result !== null) {
            return $result;
        }

        if ($this->whoisApiKey === null) {
            // No fallback configured — behave exactly as before.
            return null;
        }

        Log::info('SmartWeb (NiRA) raw WHOIS failed, trying HTTPS WHOIS API fallback', ['domain' => $domain]);

        return $this->checkViaHttpFallback($domain);
    }

    /**
     * Original port-43 socket path. Returns null on any failure so the
     * caller can decide whether to fall through to the HTTP API — this
     * method never talks to the network beyond the raw WHOIS socket.
     */
    private function checkViaRawWhois(string $domain): ?array
    {
        try {
            $connection = @fsockopen($this->whoisHost, $this->whoisPort, $errno, $errstr, $this->timeout);

            if ($connection === false) {
                Log::warning('SmartWeb (NiRA) WHOIS connection failed', [
                    'domain' => $domain,
                    'errno' => $errno,
                    'errstr' => $errstr,
                ]);

                return null;
            }

            stream_set_timeout($connection, $this->timeout);
            fwrite($connection, $domain."\r\n");

            $response = '';
            while (! feof($connection)) {
                $chunk = fread($connection, 4096);
                if ($chunk === false) {
                    break;
                }
                $response .= $chunk;
            }

            fclose($connection);

            if (trim($response) === '') {
                Log::warning('SmartWeb (NiRA) WHOIS returned an empty response', ['domain' => $domain]);

                return null;
            }

            return $this->parseAvailability($domain, $response);
        } catch (Throwable $e) {
            Log::warning('SmartWeb (NiRA) WHOIS lookup error', [
                'domain' => $domain,
                'message' => $e->getMessage(),
            ]);

            return null;
        }
    }

    /**
     * HTTPS fallback via WhoisXML API (or a compatible WHOIS-as-a-service
     * provider) for when raw port-43 WHOIS is blocked or unreachable —
     * e.g. most shared hosting. Swap the query params / response parsing
     * here if you use a different provider; the rest of the class is
     * provider-agnostic.
     *
     * WhoisXML API's WhoisService returns JSON shaped roughly like:
     * {"WhoisRecord": {"dataError": "MISSING_WHOIS_DATA", ...}} for an
     * available domain, or {"WhoisRecord": {"domainName": "...", ...}}
     * for a registered one. "MISSING_WHOIS_DATA" is their equivalent of
     * NiRA's "No Object Found".
     */
    private function checkViaHttpFallback(string $domain): ?array
    {
        try {
            $response = Http::timeout($this->whoisApiTimeout)->get($this->whoisApiUrl, [
                'apiKey' => $this->whoisApiKey,
                'domainName' => $domain,
                'outputFormat' => 'JSON',
            ]);

            if (! $response->successful()) {
                Log::warning('SmartWeb WHOIS API fallback failed', [
                    'domain' => $domain,
                    'status' => $response->status(),
                    'body' => Str::limit($response->body(), 500),
                ]);

                return null;
            }

            $payload = $response->json();
            $record = $payload['WhoisRecord'] ?? null;

            if (! is_array($record)) {
                Log::warning('SmartWeb WHOIS API fallback returned an unexpected shape', [
                    'domain' => $domain,
                    'body' => Str::limit($response->body(), 500),
                ]);

                return null;
            }

            $dataError = (string) ($record['dataError'] ?? '');

            if ($dataError === 'MISSING_WHOIS_DATA') {
                return [
                    'available' => true,
                    'premium' => false,
                    'price' => null,
                    'provider' => 'smartweb',
                ];
            }

            if (! empty($record['domainName'])) {
                return [
                    'available' => false,
                    'premium' => false,
                    'price' => null,
                    'provider' => 'smartweb',
                ];
            }

            Log::warning('SmartWeb WHOIS API fallback returned an unrecognized record shape', [
                'domain' => $domain,
                'body' => Str::limit($response->body(), 500),
            ]);

            return null;
        } catch (ConnectionException $e) {
            Log::warning('SmartWeb WHOIS API fallback connection error', [
                'domain' => $domain,
                'message' => $e->getMessage(),
            ]);

            return null;
        }
    }

    /**
     * Only claims .ng-family TLDs — anything else (.com, .co, etc) is
     * Namecheap's territory. Matching on a trailing ".ng" catches every
     * NG variant (.ng, .com.ng, .org.ng, .gov.ng, the state .gov.ng
     * subdomains, ...) without having to enumerate the full list.
     */
    public function supports(string $domain): bool
    {
        return Str::endsWith(strtolower($domain), '.ng');
    }

    /**
     * NiRA's WHOIS output doesn't follow a strict machine-readable
     * contract, so this stays deliberately conservative: only a
     * confident "No Object Found" (available) or "Domain Name:" present
     * (taken) is trusted. Anything else is treated as a failed lookup
     * rather than risking a wrong available/taken verdict.
     */
    private function parseAvailability(string $domain, string $response): ?array
    {
        if (Str::contains($response, $this->notFoundNeedle, ignoreCase: true)) {
            return [
                'available' => true,
                'premium' => false,
                'price' => null,
                'provider' => 'smartweb',
            ];
        }

        if (Str::contains($response, 'Domain Name:', ignoreCase: true)) {
            return [
                'available' => false,
                'premium' => false,
                'price' => null,
                'provider' => 'smartweb',
            ];
        }

        Log::warning('SmartWeb (NiRA) WHOIS returned an unrecognized response shape', [
            'domain' => $domain,
            'body' => Str::limit($response, 500),
        ]);

        return null;
    }
}
