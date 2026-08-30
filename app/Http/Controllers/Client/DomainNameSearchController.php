<?php

namespace App\Http\Controllers\Client;

use App\Contracts\DomainNameSearchProvider;
use App\Http\Controllers\Controller;
use App\Models\DomainNameSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Powers the domain-search step in the order wizard (client/orders/New.tsx)
 * for packages where Package::needs_domain_search is true (currently just
 * 'branding'). Lives under the authenticated portal group, unlike
 * CacNameSearchController which is also used by the public marketing page
 * and so stays open to guests — a domain check only ever happens inside
 * this authenticated flow, so there's no guest use case to support here.
 */
class DomainNameSearchController extends Controller
{
    public function __construct(private readonly DomainNameSearchProvider $provider)
    {
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            // Allows multi-label TLDs like .com.ng / .org.ng — see the
            // public DomainNameSearchController for the same fix.
            'domain' => ['required', 'string', 'min:4', 'max:255', 'regex:/^[a-z0-9-]+(\.[a-z]{2,})+$/i'],
        ]);

        $result = $this->provider->checkDomain($data['domain']);

        $search = DomainNameSearch::create([
            'domain' => $data['domain'],
            'available' => $result['available'] ?? null,
            'premium' => $result['premium'] ?? false,
            'price' => $result['price'] ?? null,
            'succeeded' => $result !== null,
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
}
