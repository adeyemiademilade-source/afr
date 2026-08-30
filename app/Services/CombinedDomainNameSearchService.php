<?php

namespace App\Services;

use App\Contracts\DomainNameSearchProvider;
use Illuminate\Support\Facades\Log;

/**
 * Powers the "both" domain-search-provider setting: rather than making
 * the user pick Namecheap vs SmartWeb up front, this looks at the TLD the
 * user actually typed and queries whichever provider(s) claim to cover
 * it — SmartWeb for .ng-family domains, Namecheap for everything else.
 * If a TLD were ever supported by both, each supporting provider is tried
 * in turn and the first successful response wins, so one provider's
 * outage doesn't take down checks for a TLD the other can also answer.
 */
class CombinedDomainNameSearchService implements DomainNameSearchProvider
{
    /** @var DomainNameSearchProvider[] */
    private array $providers;

    public function __construct(NamecheapService $namecheap, SmartWebService $smartweb)
    {
        $this->providers = [$namecheap, $smartweb];
    }

    public function checkDomain(string $domain): ?array
    {
        $supporting = array_filter($this->providers, fn (DomainNameSearchProvider $provider) => $provider->supports($domain));

        if (empty($supporting)) {
            Log::warning('No domain-search provider supports this TLD', ['domain' => $domain]);

            return null;
        }

        foreach ($supporting as $provider) {
            $result = $provider->checkDomain($domain);

            if ($result !== null) {
                return $result;
            }
        }

        // Every supporting provider failed outright.
        return null;
    }

    public function supports(string $domain): bool
    {
        foreach ($this->providers as $provider) {
            if ($provider->supports($domain)) {
                return true;
            }
        }

        return false;
    }
}
