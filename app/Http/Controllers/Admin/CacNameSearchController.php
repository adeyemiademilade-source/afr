<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CacNameSearch;
use App\Models\CacNameSearchSetting;
use App\Models\CacProviderWalletEntry;
use App\Models\CacProviderWalletReconciliation;
use App\Support\CacWallets;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CacNameSearchController extends Controller
{
    // Matches the frontend's ENTITY_TYPES ids — same list the public
    // search form and CacNameSearchController::store() use.
    private const ENTITY_TYPES = [
        'business-name', 'private-ltd', 'plc', 'llp', 'ngo-trustee', 'trademark',
    ];

    private const PROVIDERS = ['prembly', 'mono', 'interswitch', 'vas_premium'];

    private const PER_PAGE_OPTIONS = [10, 20, 50, 100];

    public function index(Request $request): Response
    {
        $filters = $request->only(['search', 'entity_type', 'status', 'provider', 'from', 'to', 'per_page']);
        $perPage = in_array((int) ($filters['per_page'] ?? 0), self::PER_PAGE_OPTIONS, true)
            ? (int) $filters['per_page']
            : 20;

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

        // Date range (YYYY-MM-DD, inclusive) — also what the accounting
        // ledger's "view searches" link uses.
        foreach (['from' => '>=', 'to' => '<='] as $key => $operator) {
            $date = $filters[$key] ?? null;

            if (is_string($date) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
                $query->whereDate('created_at', $operator, $date);
            }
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

        // Total cost of everything the filters match, not just this page.
        $filteredCost = round((float) (clone $query)->sum('cost'), 2);

        $searches = $query
            ->latest()
            ->paginate($perPage)
            ->withQueryString()
            ->through(fn (CacNameSearch $search) => [
                'id' => $search->id,
                'name' => $search->name,
                'entity_type' => $search->entity_type,
                'available' => $search->available,
                'similar' => $search->similar,
                'api_response' => $search->api_response,
                'cost' => $search->cost !== null ? (float) $search->cost : null,
                'succeeded' => $search->succeeded,
                'provider' => $search->provider,
                'ip_address' => $search->ip_address,
                'user' => $search->user ? ['id' => $search->user->id, 'name' => $search->user->name] : null,
                'created_at' => $search->created_at,
            ]);

        return Inertia::render('admin/cac-name-searches/Index', [
            'searches' => $searches,
            'filters' => $filters,
            'filteredCost' => $filteredCost,
            'wallets' => CacWallets::all(),
            'lowBalanceThreshold' => CacNameSearchSetting::current()->low_balance_threshold !== null
                ? (float) CacNameSearchSetting::current()->low_balance_threshold
                : null,
            'walletEntries' => $this->walletEntries(),
            'reconciliations' => $this->reconciliations(),
            'entityTypes' => self::ENTITY_TYPES,
            'analytics' => $this->analytics(),
        ]);
    }

    public function destroy(CacNameSearch $cacNameSearch): RedirectResponse
    {
        $cacNameSearch->delete();

        // Its cost no longer counts against the wallet.
        CacWallets::syncAll();

        return back();
    }

    /**
     * Switches which API (Prembly/Mono/Interswitch/VAS Premium) powers the public
     * name-search endpoint. Takes effect immediately —
     * CacNameSearchServiceProvider reads this same row on every request,
     * no cache/queue restart needed.
     */
    public function updateProvider(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'driver' => ['required', 'string', Rule::in(self::PROVIDERS)],
        ]);

        CacNameSearchSetting::current()->update(['driver' => $validated['driver']]);

        return back();
    }

    /** Sets (or clears) what one logged API call cost. */
    public function updateCost(Request $request, CacNameSearch $cacNameSearch): RedirectResponse
    {
        $validated = $request->validate([
            'cost' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
        ]);

        $cacNameSearch->update(['cost' => isset($validated['cost']) ? round((float) $validated['cost'], 2) : null]);

        CacWallets::syncAll();

        return back();
    }

    /**
     * Price per API call by provider. New searches are priced from this when
     * they are logged; `backfill` also prices the existing unpriced searches
     * whose call went through (the provider replied or the lookup succeeded).
     */
    public function updatePrices(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'prices' => ['required', 'array'],
            'prices.*' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'backfill' => ['sometimes', 'boolean'],
        ]);

        $prices = [];
        foreach (self::PROVIDERS as $provider) {
            $price = $validated['prices'][$provider] ?? null;

            if ($price !== null && $price !== '') {
                $prices[$provider] = round((float) $price, 2);
            }
        }

        CacNameSearchSetting::current()->update(['call_prices' => $prices ?: null]);

        if ($request->boolean('backfill')) {
            foreach ($prices as $provider => $price) {
                CacNameSearch::query()
                    ->where('provider', $provider)
                    ->whereNull('cost')
                    ->where(fn ($q) => $q->where('succeeded', true)->orWhereNotNull('api_response'))
                    ->update(['cost' => $price]);
            }

            CacWallets::syncAll();
        }

        return back();
    }

    /** Records money put into a provider's wallet (or a signed correction to its balance). */
    public function storeWalletEntry(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'provider' => ['required', Rule::in(self::PROVIDERS)],
            'type' => ['required', Rule::in(CacProviderWalletEntry::TYPES)],
            // A top-up is always money in; a correction may be negative.
            'amount' => [
                'required', 'numeric', 'between:-9999999,9999999', 'not_in:0',
                fn ($attribute, $value, $fail) => $request->input('type') === 'topup' && (float) $value < 0
                    ? $fail('A top-up must be a positive amount — use a correction to reduce the balance.')
                    : null,
            ],
            'funded_at' => ['nullable', 'date', 'before_or_equal:today'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        CacProviderWalletEntry::create([
            'provider' => $validated['provider'],
            'type' => $validated['type'],
            'amount' => round((float) $validated['amount'], 2),
            'funded_at' => $validated['funded_at'] ?? now()->toDateString(),
            'note' => $validated['note'] ?? null,
            'recorded_by' => $request->user()?->id,
        ]);

        CacWallets::syncAll();

        return back();
    }

    /**
     * Compares the balance the provider's own dashboard shows with the books.
     * Optionally posts the difference as a correction so they agree again.
     */
    public function reconcileWallet(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'provider' => ['required', Rule::in(self::PROVIDERS)],
            'provider_balance' => ['required', 'numeric', 'between:-9999999,9999999'],
            'adjust' => ['sometimes', 'boolean'],
            'note' => ['nullable', 'string', 'max:200'],
        ]);

        $result = CacWallets::reconcile(
            $validated['provider'],
            (float) $validated['provider_balance'],
            $request->user()?->id,
            $request->boolean('adjust'),
            $validated['note'] ?? null,
        );

        if ($result === null) {
            throw ValidationException::withMessages([
                'provider_balance' => 'Record a top-up for this provider first — reconciliation needs a tracked wallet.',
            ]);
        }

        return back();
    }

    /** Removes a mistaken wallet entry; the balance recalculates. */
    public function destroyWalletEntry(CacProviderWalletEntry $entry): RedirectResponse
    {
        $entry->delete();

        CacWallets::syncAll();

        return back();
    }

    /** Updates the balance at which wallets raise the low-balance alert (blank = alert only when empty). */
    public function updateLowBalanceThreshold(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'threshold' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
        ]);

        $setting = CacNameSearchSetting::current();
        $setting->update([
            'low_balance_threshold' => isset($validated['threshold']) ? round((float) $validated['threshold'], 2) : null,
            // A new threshold re-arms every alert against the new level.
            'low_balance_alerted' => null,
        ]);

        CacWallets::syncAll();

        return back();
    }

    /** @return array<int, array<string, mixed>> */
    private function reconciliations(): array
    {
        return CacProviderWalletReconciliation::query()
            ->with('recordedBy:id,name')
            ->latest('id')
            ->limit(10)
            ->get()
            ->map(fn (CacProviderWalletReconciliation $r) => [
                'id' => $r->id,
                'provider' => $r->provider,
                'ledger_balance' => (float) $r->ledger_balance,
                'provider_balance' => (float) $r->provider_balance,
                'variance' => (float) $r->variance,
                'adjusted' => $r->adjustment_entry_id !== null,
                'note' => $r->note,
                'recorded_by' => $r->recordedBy?->name,
                'created_at' => $r->created_at->toDateTimeString(),
            ])
            ->all();
    }

    /** @return array<int, array<string, mixed>> */
    private function walletEntries(): array
    {
        return CacProviderWalletEntry::query()
            ->with('recordedBy:id,name')
            ->orderByDesc('funded_at')
            ->orderByDesc('id')
            ->limit(15)
            ->get()
            ->map(fn (CacProviderWalletEntry $e) => [
                'id' => $e->id,
                'provider' => $e->provider,
                'type' => $e->type,
                'amount' => (float) $e->amount,
                'funded_at' => $e->funded_at->toDateString(),
                'note' => $e->note,
                'recorded_by' => $e->recordedBy?->name,
            ])
            ->all();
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
            'total_cost' => round((float) CacNameSearch::sum('cost'), 2),
            'call_prices' => CacNameSearchSetting::current()->call_prices ?? (object) [],
            'by_provider' => CacNameSearch::query()
                ->whereNotNull('provider')
                ->selectRaw('provider, count(*) as total, sum(case when succeeded then 1 else 0 end) as succeeded, coalesce(sum(cost), 0) as cost')
                ->groupBy('provider')
                ->get(),
        ];
    }
}