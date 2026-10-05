<?php

namespace App\Services;

use App\Contracts\DomainNameSearchProvider;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * Decorator that wraps any DomainNameSearchProvider (SmartWebService,
 * NamecheapService, or CombinedDomainNameSearchService) with a short-lived
 * cache of successful results, keyed per domain.
 *
 * Why this matters: the extension-picker flow fans a single user search
 * out into one provider call per TLD (see
 * DomainNameSearchController::checkExtensions), and users re-submitting
 * the same domain (typos, double-clicks, back/forward through the order
 * wizard) is common — each of those was previously a fresh WHOIS socket
 * call or a billed HTTP API request. This cache absorbs that duplication
 * without changing anything about how providers are chosen or how
 * results are shaped.
 *
 * Deliberately conservative about what gets cached:
 *  - A null result (provider failure — blocked port, timeout, non-2xx)
 *    is NEVER cached, so a transient outage doesn't get "stuck" as a
 *    wrong answer; the very next request retries the provider for real.
 *  - Only a definite available/taken verdict is cached, for cache_ttl
 *    seconds (config('services.domain_name_search.cache_ttl'), default
 *    60s) — long enough to absorb bursts, short enough that a domain
 *    someone else just registered doesn't stay shown as available.
 */
class CachingDomainNameSearchProvider implements DomainNameSearchProvider
{
    private int $ttl;

    public function __construct(private readonly DomainNameSearchProvider $inner)
    {
        $this->ttl = (int) config('services.domain_name_search.cache_ttl', 60);
    }

    public function checkDomain(string $domain): ?array
    {
        if ($this->ttl <= 0) {
            return $this->inner->checkDomain($domain);
        }

        $key = $this->cacheKey($domain);
        $cached = Cache::get($key);

        if (is_array($cached)) {
            return $cached;
        }

        $result = $this->inner->checkDomain($domain);

        // Only cache a real, confident answer — never a failure. A null
        // (or a result missing the 'available' key entirely) is left
        // uncached so the next request tries the provider again.
        if ($result !== null && array_key_exists('available', $result) && $result['available'] !== null) {
            Cache::put($key, $result, $this->ttl);
        }

        return $result;
    }

    public function supports(string $domain): bool
    {
        return $this->inner->supports($domain);
    }

    private function cacheKey(string $domain): string
    {
        return 'domain_name_search:'.Str::lower($domain);
    }
}
