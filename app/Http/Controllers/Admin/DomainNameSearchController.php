<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DomainNameSearch;
use App\Models\DomainNameSearchSetting;
use App\Models\DomainTldPrice;
use App\Services\IpLocationService;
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
    public function index(Request $request, IpLocationService $ipLocation): Response
    {
        $filters = $request->validate([
            'domain' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:available,taken,failed'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'provider' => ['nullable', 'in:namecheap,smartweb'],
            'per_page' => ['nullable', 'integer', 'in:10,20,50,100'],
        ]);
        $perPage = (int) ($filters['per_page'] ?? 20);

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

        if (!empty($filters['provider'])) {
            $query->where('provider', $filters['provider']);
        }

        if (!empty($filters['from'])) {
            $query->whereDate('created_at', '>=', $filters['from']);
        }

        if (!empty($filters['to'])) {
            $query->whereDate('created_at', '<=', $filters['to']);
        }

        // ->through() maps each row after pagination without disturbing
        // the paginator's own meta (current_page/last_page/total stay
        // correct) — location is resolved per row here rather than on
        // the model itself so DomainNameSearch stays a plain log of what
        // the provider returned, with no runtime HTTP lookup baked in.
        $searches = $query->paginate($perPage)->withQueryString()->through(
            fn (DomainNameSearch $search) => [
                'id' => $search->id,
                'domain' => $search->domain,
                'available' => $search->available,
                'premium' => $search->premium,
                'price' => $search->price,
                'succeeded' => $search->succeeded,
                'provider' => $search->provider,
                'ip_address' => $search->ip_address,
                'location' => $ipLocation->locate($search->ip_address),
                'created_at' => $search->created_at,
                'user' => $search->user,
            ]
        );

        // Reliability summary over the last 30 days, independent of the
        // filters above — this is meant to answer "is Namecheap healthy
        // right now", not "is this filtered slice healthy".
        $recent = DomainNameSearch::where('created_at', '>=', now()->subDays(30));
        $recentTotal = (clone $recent)->count();
        $recentFailed = (clone $recent)->where('succeeded', false)->count();
        $recentAvailable = (clone $recent)->where('succeeded', true)->where('available', true)->count();
        $recentTaken = (clone $recent)->where('succeeded', true)->where('available', false)->count();

        return Inertia::render('admin/domain-name-searches/Index', [
            'searches' => $searches,
            'filters' => $filters,
            'stats' => [
                'total_30d' => $recentTotal,
                'failed_30d' => $recentFailed,
                'available_30d' => $recentAvailable,
                'taken_30d' => $recentTaken,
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
            // Rate used to convert Namecheap's premium-domain USD quotes
            // to Naira (see DomainNameSearchController::resolvePrice() —
            // the public/guest controller, not this one). Cast to float
            // since the model casts it 'decimal:2', which Inertia would
            // otherwise serialize as a string and break the number input
            // on the frontend.
            'exchangeRate' => (float) DomainNameSearchSetting::current()->usd_to_ngn_rate,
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
     * Updates the USD -> NGN rate used to convert Namecheap's
     * premium-domain quotes (see the public/guest
     * DomainNameSearchController::resolvePrice()) — takes effect on the
     * very next domain check, same "no deploy" behaviour as
     * updateProvider() above. Only affects new checks going forward;
     * price on already-logged rows in this table isn't retroactively
     * recalculated.
     */
    public function updateExchangeRate(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'usd_to_ngn_rate' => ['required', 'numeric', 'min:0.01'],
        ]);

        DomainNameSearchSetting::current()->update(['usd_to_ngn_rate' => $validated['usd_to_ngn_rate']]);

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
