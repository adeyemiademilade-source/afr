<?php

namespace App\Http\Controllers;

use App\Contracts\DomainNameSearchProvider;
use App\Models\DomainNameSearch;
use App\Models\DomainNameSearchSetting;
use App\Models\DomainTldPrice;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Domain-availability check — mirrors CacNameSearchController. Open to
 * guests (no account required to check a domain), same as the CAC
 * name-search widget: anyone can see whether a domain is free. The
 * account/payment gate sits later, at the point a client wants to
 * actually claim a domain (register()'d into the order wizard from
 * domain-search-block.jsx), not at the search itself. Throttled since
 * each hit costs a provider call (Namecheap and/or SmartWeb, depending
 * on the admin-toggleable driver — see DomainNameSearchServiceProvider).
 */
class DomainNameSearchController extends Controller
{
    public function __construct(private readonly DomainNameSearchProvider $provider)
    {
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            // Allows multi-label TLDs like .com.ng / .org.ng, not just a
            // single ".xx" suffix — a plain "yourbusiness.com" pattern
            // rejects exactly the .com.ng-style domains this endpoint is
            // meant to support.
            'domain' => ['required', 'string', 'min:4', 'max:255', 'regex:/^[a-z0-9-]+(\.[a-z]{2,})+$/i'],
        ]);

        $result = $this->provider->checkDomain($data['domain']);
        $price = $this->resolvePrice($data['domain'], $result);

        $search = DomainNameSearch::create([
            'domain' => $data['domain'],
            'available' => $result['available'] ?? null,
            'premium' => $result['premium'] ?? false,
            'price' => $price,
            'succeeded' => $result !== null,
            // Whichever concrete driver actually answered (namecheap or
            // smartweb) — set by the provider itself, including when
            // resolved through CombinedDomainNameSearchService. Falls back
            // to 'namecheap' only for the (should-be-impossible) case of a
            // successful result with no provider tag.
            'provider' => $result['provider'] ?? 'namecheap',
            'user_id' => $request->user()?->id,
            'ip_address' => $request->ip(),
        ]);

        if ($result === null) {
            return response()->json([
                'succeeded' => false,
                'message' => 'The domain check service is temporarily unavailable. Please try again shortly.',
            ], 502);
        }

        return response()->json([
            'succeeded' => true,
            'id' => $search->id,
            'domain' => $search->domain,
            'available' => $search->available,
            'premium' => $search->premium,
            'price' => $search->price,
        ]);
    }

    /**
     * Extension picker: given a base label (a business/brand name with no
     * TLD, e.g. "adaezafoods"), checks availability across every active
     * DomainTldPrice row and returns live per-extension results in one
     * call — the client types the name once and sees every extension's
     * availability and price side by side, instead of guessing a TLD and
     * checking domains one at a time via store() above.
     *
     * Each candidate domain still gets its own provider call (and its own
     * DomainNameSearch row, same as store() — auditability shouldn't
     * depend on which endpoint the client happened to use) but only
     * against a provider that actually supports() that TLD, so a request
     * against, say, Namecheap for a .com.ng candidate isn't attempted and
     * counted as a failure — see CombinedDomainNameSearchService's
     * per-TLD routing.
     *
     * A single TLD's provider call failing doesn't fail the whole
     * response — that row just comes back with succeeded=false so the
     * rest of the extensions the client can act on aren't blocked by one
     * flaky lookup.
     */
    public function checkExtensions(Request $request): JsonResponse
    {
        $data = $request->validate([
            // Base label only — no dots. The TLD comes from the catalog,
            // not the client, so this can't be used to smuggle in a
            // domain string the regex above would otherwise reject.
            'label' => ['required', 'string', 'min:2', 'max:63', 'regex:/^[a-z0-9-]+$/i'],
        ]);

        $label = strtolower($data['label']);

        $tlds = DomainTldPrice::query()->active()->orderBy('sort_order')->get();

        $results = $tlds->map(function (DomainTldPrice $tldRow) use ($label, $request) {
            $domain = "{$label}.{$tldRow->tld}";

            if (! $this->provider->supports($domain)) {
                return [
                    'tld' => $tldRow->label,
                    'domain' => $domain,
                    'succeeded' => false,
                    'available' => null,
                    'premium' => false,
                    'price' => $tldRow->price !== null ? (float) $tldRow->price : null,
                    'message' => 'Not carried by the current domain-search provider.',
                ];
            }

            $result = $this->provider->checkDomain($domain);
            $price = $this->resolvePrice($domain, $result);

            $search = DomainNameSearch::create([
                'domain' => $domain,
                'available' => $result['available'] ?? null,
                'premium' => $result['premium'] ?? false,
                'price' => $price,
                'succeeded' => $result !== null,
                'provider' => $result['provider'] ?? 'namecheap',
                'user_id' => $request->user()?->id,
                'ip_address' => $request->ip(),
            ]);

            return [
                'tld' => $tldRow->label,
                'domain' => $domain,
                'succeeded' => $result !== null,
                'id' => $result !== null ? $search->id : null,
                'available' => $search->available,
                'premium' => $search->premium,
                'price' => $search->price !== null ? (float) $search->price : null,
                'message' => $result === null ? 'Availability check failed for this extension.' : null,
            ];
        });

        return response()->json([
            'succeeded' => true,
            'label' => $label,
            'results' => $results->values(),
        ]);
    }

    /**
     * A provider's checkDomain() only ever returns a price for a premium
     * (aftermarket) domain — a standard registration has no per-domain
     * price from Namecheap's domains.check or SmartWeb's WHOIS lookup at
     * all (see both drivers' doc comments). So: premium domains keep
     * whatever the provider quoted; everything else falls back to our
     * own DomainTldPrice catalog, matched by the domain's TLD. Still
     * null if neither has an answer (e.g. the TLD isn't in the catalog
     * yet) — callers already treat a null price as "quote after
     * assessment", which is the honest answer in that case too.
     *
     * A premium quote is converted USD -> NGN here, at the point the
     * price first enters the system, rather than left raw and converted
     * wherever it's displayed — every consumer (this response, the order
     * wizard, the admin table) then just shows a Naira amount like every
     * other price on the platform, with no risk of one of them forgetting
     * to convert and quoting a client in USD by mistake.
     */
    private function resolvePrice(string $domain, ?array $result): ?float
    {
        if ($result === null) {
            return null;
        }

        if (! empty($result['premium'])) {
            return isset($result['price'])
                ? round($result['price'] * (float) DomainNameSearchSetting::current()->usd_to_ngn_rate, 2)
                : null;
        }

        return DomainTldPrice::priceFor($domain);
    }
}
