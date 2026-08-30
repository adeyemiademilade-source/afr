<?php

namespace App\Services;

use App\Contracts\DomainNameSearchProvider;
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
 * If SmartWeb later publishes a real HTTP check-availability endpoint,
 * swap the body of checkDomain() for an Http::get() call the same way
 * NamecheapService does it — the public interface here won't need to
 * change.
 */
class SmartWebService implements DomainNameSearchProvider
{
    private string $whoisHost;
    private int $whoisPort;
    private int $timeout;
    private string $notFoundNeedle;

    public function __construct()
    {
        $this->whoisHost = (string) config('services.smartweb.whois_host', 'whois.nic.net.ng');
        $this->whoisPort = (int) config('services.smartweb.whois_port', 43);
        $this->timeout = (int) config('services.smartweb.timeout', 10);
        $this->notFoundNeedle = (string) config('services.smartweb.not_found_needle', 'No Object Found');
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
