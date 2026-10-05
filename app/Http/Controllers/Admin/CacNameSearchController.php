<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CacNameSearch;
use App\Models\CacNameSearchSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CacNameSearchController extends Controller
{
    // Matches the frontend's ENTITY_TYPES ids — same list the public
    // search form and CacNameSearchController::store() use.
    private const ENTITY_TYPES = [
        'business-name', 'private-ltd', 'plc', 'llp', 'ngo-trustee', 'trademark',
    ];

    public function index(Request $request): Response
    {
        $filters = $request->only(['search', 'entity_type', 'status', 'provider']);

        $query = CacNameSearch::query()->with('user:id,name');

        if ($filters['search'] ?? null) {
            $query->where('name', 'like', '%'.$filters['search'].'%');
        }

        if ($filters['entity_type'] ?? null) {
            $query->where('entity_type', $filters['entity_type']);
        }

        if ($filters['provider'] ?? null) {
            $query->where('provider', $filters['provider']);
        }

        // "status" is derived over succeeded/available rather than a raw
        // column: a search only has an available/taken verdict when the
        // Prembly call itself succeeded.
        match ($filters['status'] ?? null) {
            'available' => $query->where('succeeded', true)->where('available', true),
            'taken' => $query->where('succeeded', true)->where('available', false),
            'failed' => $query->where('succeeded', false),
            default => null,
        };

        $searches = $query
            ->latest()
            ->paginate(20)
            ->withQueryString()
            ->through(fn (CacNameSearch $search) => [
                'id' => $search->id,
                'name' => $search->name,
                'entity_type' => $search->entity_type,
                'available' => $search->available,
                'similar' => $search->similar,
                'succeeded' => $search->succeeded,
                'provider' => $search->provider,
                'ip_address' => $search->ip_address,
                'user' => $search->user ? ['id' => $search->user->id, 'name' => $search->user->name] : null,
                'created_at' => $search->created_at,
            ]);

        return Inertia::render('admin/cac-name-searches/Index', [
            'searches' => $searches,
            'filters' => $filters,
            'entityTypes' => self::ENTITY_TYPES,
            'analytics' => $this->analytics(),
        ]);
    }

    public function destroy(CacNameSearch $cacNameSearch): RedirectResponse
    {
        $cacNameSearch->delete();

        return back();
    }

    /**
     * Switches which API (Prembly/Mono/Interswitch) powers the public
     * name-search endpoint. Takes effect immediately —
     * CacNameSearchServiceProvider reads this same row on every request,
     * no cache/queue restart needed.
     */
    public function updateProvider(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'driver' => ['required', 'string', Rule::in(['prembly', 'mono', 'interswitch'])],
        ]);

        CacNameSearchSetting::current()->update(['driver' => $validated['driver']]);

        return back();
    }

    private function analytics(): array
    {
        $succeededQuery = fn () => CacNameSearch::where('succeeded', true);

        $topEntityType = CacNameSearch::query()
            ->selectRaw('entity_type, count(*) as total')
            ->groupBy('entity_type')
            ->orderByDesc('total')
            ->first();

        return [
            'total' => CacNameSearch::count(),
            'available' => $succeededQuery()->where('available', true)->count(),
            'taken' => $succeededQuery()->where('available', false)->count(),
            'failed' => CacNameSearch::where('succeeded', false)->count(),
            'unique_searchers' => CacNameSearch::whereNotNull('user_id')->distinct('user_id')->count('user_id'),
            'top_entity_type' => $topEntityType?->entity_type,
            'active_provider' => CacNameSearchSetting::current()->driver,
            'by_provider' => CacNameSearch::query()
                ->whereNotNull('provider')
                ->selectRaw('provider, count(*) as total, sum(case when succeeded then 1 else 0 end) as succeeded')
                ->groupBy('provider')
                ->get(),
        ];
    }
}