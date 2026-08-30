<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DomainNameSearch;
use App\Models\DomainNameSearchSetting;
use App\Models\DomainTldPrice;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Staff-facing read-only view of domain-availability checks (Namecheap
 * and/or SmartWeb) — both guest lookups from the welcome page's
 * domain-search widget and checks run from the client order wizard's
 * domain-search step (branding packages). Mirrors Admin\CacNameSearchController
 * — same shape of filters, pagination, and reliability summary, just over
 * domain_name_searches instead of cac_name_searches. No store/update/
 * destroy over the search log itself: that table is only ever written by
 * the public/guest-accessible DomainNameSearchController, staff just
 * review it. updateProvider() below is the one write action, and it only
 * touches the driver setting, not the log.
 */
class DomainNameSearchController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'domain' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:available,taken,failed'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
        ]);

        $query = DomainNameSearch::query()
            ->with('user:id,name,email')
            ->latest();

        if (!empty($filters['domain'])) {
            $query->where('domain', 'like', '%' . $filters['domain'] . '%');
        }

        // Three-way status filter collapses the two underlying booleans
        // (succeeded/available) into the question an admin actually asks:
        // "did the provider respond, and if so was the domain free?"
        if (!empty($filters['status'])) {
            match ($filters['status']) {
                'failed' => $query->where('succeeded', false),
                'available' => $query->where('succeeded', true)->where('available', true),
                'taken' => $query->where('succeeded', true)->where('available', false),
            };
        }

        if (!empty($filters['from'])) {
            $query->whereDate('created_at', '>=', $filters['from']);
        }

        if (!empty($filters['to'])) {
            $query->whereDate('created_at', '<=', $filters['to']);
        }

        $searches = $query->paginate(20)->withQueryString();

        // Reliability summary over the last 30 days, independent of the
        // filters above — this is meant to answer "is Namecheap healthy
        // right now", not "is this filtered slice healthy".
        $recent = DomainNameSearch::where('created_at', '>=', now()->subDays(30));
        $recentTotal = (clone $recent)->count();
        $recentFailed = (clone $recent)->where('succeeded', false)->count();

        return Inertia::render('admin/domain-name-searches/Index', [
            'searches' => $searches,
            'filters' => $filters,
            'stats' => [
                'total_30d' => $recentTotal,
                'failed_30d' => $recentFailed,
                'success_rate_30d' => $recentTotal > 0
                    ? round((($recentTotal - $recentFailed) / $recentTotal) * 100, 1)
                    : null,
                'active_provider' => DomainNameSearchSetting::current()->driver,
                'by_provider' => DomainNameSearch::query()
                    ->whereNotNull('provider')
                    ->selectRaw('provider, count(*) as total, sum(case when succeeded then 1 else 0 end) as succeeded')
                    ->groupBy('provider')
                    ->get(),
            ],
            // Powers the "Extension pricing" panel on the same page —
            // the standard (non-premium) registration price per TLD that
            // DomainNameSearchController::checkExtensions() reads from at
            // search time. Ordered the same way the client-facing
            // extension picker shows them (sort_order), inactive rows
            // included so staff can see and re-enable them here, not
            // just add new ones.
            'tldPrices' => DomainTldPrice::query()->orderBy('sort_order')->orderBy('tld')->get(),
        ]);
    }

    /**
     * Switches which service answers the public/portal domain-search
     * endpoints — 'namecheap', 'smartweb', or 'both' (auto-routes each
     * search to whichever provider covers that TLD; see
     * CombinedDomainNameSearchService). Takes effect immediately —
     * DomainNameSearchServiceProvider reads this same row on every
     * request, no cache/queue restart needed.
     */
    public function updateProvider(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'driver' => ['required', 'string', Rule::in(['namecheap', 'smartweb', 'both'])],
        ]);

        DomainNameSearchSetting::current()->update(['driver' => $validated['driver']]);

        return back();
    }

    /**
     * Adds a new TLD to the extension-picker catalog — e.g. staff decide
     * to start carrying .africa or .biz.ng. 'tld' is stored without the
     * leading dot (see the migration's doc comment) so it matches
     * straight off the end of a checked domain string; the client only
     * ever types the leading-dot 'label' form here, so the leading dot
     * is stripped rather than asking staff to remember the stored
     * convention.
     */
    public function storeTldPrice(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'tld' => ['required', 'string', 'max:63', 'regex:/^\.?[a-z0-9.]+$/i'],
            'label' => ['required', 'string', 'max:32'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        DomainTldPrice::query()->create([
            'tld' => strtolower(ltrim($validated['tld'], '.')),
            'label' => $validated['label'],
            'price' => $validated['price'] ?? null,
            'sort_order' => $validated['sort_order'] ?? 0,
            'active' => true,
        ]);

        return back();
    }

    /**
     * Edits an existing TLD's price/label/active flag/ordering. Takes
     * effect immediately for both the single-domain check (store()'s
     * price fallback) and the extension picker (checkExtensions()) —
     * neither caches this table, so no deploy or restart needed, same
     * as updateProvider() above.
     */
    public function updateTldPrice(Request $request, DomainTldPrice $tldPrice): RedirectResponse
    {
        $validated = $request->validate([
            'label' => ['sometimes', 'required', 'string', 'max:32'],
            'price' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $tldPrice->update($validated);

        return back();
    }

    /**
     * Removes a TLD from the catalog entirely — for retiring a TLD the
     * provider no longer carries. Deliberately a hard delete rather than
     * folding into 'active': there's no history worth keeping on a row
     * that's just "extension, price" with no relationship to past
     * orders (unlike domain_name_searches, which logs actual checks and
     * is never touched here). Toggling 'active' via updateTldPrice()
     * above is the right call for "stop offering it for now but might
     * come back" — this is for "delete the row".
     */
    public function destroyTldPrice(DomainTldPrice $tldPrice): RedirectResponse
    {
        $tldPrice->delete();

        return back();
    }
}
