<?php

namespace App\Http\Controllers;

use App\Contracts\CacNameSearchProvider;
use App\Models\CacNameSearch;
use App\Models\CacNameSearchSetting;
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
        ]);

        $entityType = $data['entity_type'] ?? 'business-name';
        $result = $this->provider->checkName($data['name'], $entityType);

        $search = CacNameSearch::create([
            'name' => $data['name'],
            'entity_type' => $entityType,
            'available' => $result['available'] ?? null,
            'similar' => $result['similar'] ?? null,
            'succeeded' => $result !== null,
            'provider' => CacNameSearchSetting::current()->driver,
            'user_id' => $request->user()?->id,
            'ip_address' => $request->ip(),
        ]);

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
        ]);
    }
}