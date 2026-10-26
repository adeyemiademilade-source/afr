<?php

namespace App\Http\Controllers;

use App\Contracts\CacNameSearchProvider;
use App\Models\CacNameSearch;
use App\Models\CacNameSearchSetting;
use App\Support\CacWallets;
use App\Support\NameSearchQuota;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CacNameSearchController extends Controller
{
    // Matches the frontend's ENTITY_TYPES ids — keep in sync with
    // resources/js/**/entity-types (or wherever the search form pulls its
    // options from).
    private const ENTITY_TYPES = [
        'business-name', 'private-ltd', 'plc', 'llp', 'ngo-trustee', 'trademark',
    ];

    public function __construct(private readonly CacNameSearchProvider $provider)
    {
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:3', 'max:255'],
            'entity_type' => ['nullable', 'string', Rule::in(self::ENTITY_TYPES)],
            // 'checkout' = the order wizard's name step. Exempt from the free
            // limit (see NameSearchQuota), capped per day instead.
            'context' => ['nullable', 'string', Rule::in(['public', 'checkout'])],
        ]);

        $source = ($data['context'] ?? 'public') === 'checkout' ? 'checkout' : 'public';
        $quota = NameSearchQuota::forRequest($request);

        // Remember this browser for a year so its free searches add up (and
        // follow it to an account) — queued so it rides on whichever response
        // we return below, including the refusals.
        Cookie::queue(Cookie::make(NameSearchQuota::COOKIE, $quota->token(), 60 * 24 * 365, null, null, null, true, false, 'lax'));

        // Refuse BEFORE calling the provider — each lookup costs a Prembly call.
        if ($source === 'public' && $quota->exhausted()) {
            return response()->json([
                'succeeded' => false,
                'code' => 'free_limit_reached',
                'message' => "You've used your {$quota->limit()} free name searches. Order a package that includes business name registration and you'll get {$quota->limit()} more.",
                'limit' => $quota->limit(),
                'packages' => $quota->packages(),
            ], 403);
        }

        if ($source === 'checkout' && $quota->checkoutCapReached()) {
            return response()->json([
                'succeeded' => false,
                'code' => 'checkout_limit_reached',
                'message' => "You've checked a lot of names today. Please try again tomorrow, or contact us and we'll help.",
            ], 429);
        }

        $entityType = $data['entity_type'] ?? 'business-name';
        $result = $this->provider->checkName($data['name'], $entityType);

        $setting = CacNameSearchSetting::current();
        $apiResponse = $this->provider->lastApiResponse();

        $search = CacNameSearch::create([
            'name' => $data['name'],
            'entity_type' => $entityType,
            'available' => $result['available'] ?? null,
            'similar' => $result['similar'] ?? null,
            // Raw provider reply (status + body), failures included.
            'api_response' => $apiResponse,
            // What this call cost: the provider's configured price, charged
            // whenever the provider actually replied (Admin → CAC name
            // searches sets the prices; Accounting reads the costs).
            'cost' => $apiResponse !== null ? $setting->priceFor($setting->driver) : null,
            'succeeded' => $result !== null,
            'provider' => $setting->driver,
            'user_id' => $request->user()?->id,
            'ip_address' => $request->ip(),
            'visitor_token' => $quota->token(),
            'source' => $source,
        ]);

        // This call may have just drawn the provider's wallet down to the
        // low-balance threshold — alert admins once if so.
        if ($search->cost !== null) {
            CacWallets::sync($setting->driver);
        }

        if ($result === null) {
            return response()->json([
                'succeeded' => false,
                'message' => 'The name check service is temporarily unavailable. Please try again shortly.',
            ], 502);
        }

        return response()->json([
            'succeeded' => true,
            'id' => $search->id,
            'name' => $search->name,
            'entity_type' => $search->entity_type,
            'available' => $search->available,
            'similar' => $search->similar,
            // Free searches left before the next paid registration resets the
            // count. Null for checkout searches (they don't use any). Counted
            // after the row above is saved, so this search is already included.
            'free_searches_remaining' => $source === 'public' ? $quota->remaining() : null,
        ]);
    }
}