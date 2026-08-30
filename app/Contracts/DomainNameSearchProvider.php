<?php

namespace App\Contracts;

interface DomainNameSearchProvider
{
    /**
     * Checks domain-name availability for a single fully-qualified domain
     * (e.g. "adaezafoods.com" or "adaezafoods.com.ng").
     *
     * Returns ['available' => bool, 'premium' => bool, 'price' => ?float,
     * 'provider' => string] on a normal response, or null if the call
     * itself failed (network error, non-2xx, or an unexpected payload
     * shape) — callers persist that as succeeded = false rather than a
     * false "taken" result. The 'provider' key identifies which concrete
     * driver actually answered (useful when this is called through
     * CombinedDomainNameSearchService, which delegates to more than one).
     */
    public function checkDomain(string $domain): ?array;

    /**
     * Whether this provider is able to sell/check the given domain's TLD
     * at all — e.g. Namecheap doesn't carry .ng-family domains, SmartWeb
     * doesn't carry generic gTLDs. Used by CombinedDomainNameSearchService
     * to route each search to the right backend(s) rather than querying a
     * provider that will just fail on that TLD.
     */
    public function supports(string $domain): bool;
}
