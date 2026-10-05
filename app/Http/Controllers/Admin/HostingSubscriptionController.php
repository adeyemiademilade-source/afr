<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\Client;
use App\Models\HostingSubscription;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Staff-facing hosting subscription management — one row per client
 * hosting account (plan, assigned server, renewal date, lifecycle
 * status), auto-created when a client buys the 'standard-web-hosting'
 * service through the order wizard (see
 * Client\ServiceOrderController::store() and
 * HostingSubscription::SERVICE_SLUG), or added directly here for a
 * client onboarded outside the wizard.
 */
class HostingSubscriptionController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in(HostingSubscription::STATUSES)],
        ]);

        $query = HostingSubscription::query()
            ->with(['client:id,name,email', 'advisor.user:id,name'])
            ->latest();

        if (!empty($filters['search'])) {
            $term = $filters['search'];
            $query->where(function ($q) use ($term) {
                $q->where('reference', 'like', "%{$term}%")
                    ->orWhere('domain', 'like', "%{$term}%")
                    ->orWhereHas('client', fn ($c) => $c->where('name', 'like', "%{$term}%"));
            });
        }

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        $subscriptions = $query->paginate(20)->withQueryString();

        return Inertia::render('admin/hosting-services/Index', [
            'subscriptions' => $subscriptions,
            'filters' => $filters,
            'stats' => [
                'active' => HostingSubscription::where('status', 'active')->count(),
                'pending' => HostingSubscription::where('status', 'pending')->count(),
                // Active subscriptions renewing within 7 days — the
                // thing an admin actually needs to act on, not just a
                // count of everything.
                'renewing_soon' => HostingSubscription::where('status', 'active')
                    ->whereNotNull('renews_at')
                    ->whereBetween('renews_at', [now()->toDateString(), now()->addDays(7)->toDateString()])
                    ->count(),
            ],
            // For the "Add subscription" form — a staff-entered record
            // for a client onboarded outside the wizard (see store()).
            'clients' => Client::orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function show(HostingSubscription $hostingService): Response
    {
        $hostingService->load([
            'client:id,name,email,phone',
            'advisor.user:id,name,email',
            'serviceOrder:id,reference,status,amount,paid,created_at',
        ]);

        return Inertia::render('admin/hosting-services/Show', [
            'subscription' => $hostingService,
            'advisors' => Advisor::with('user:id,name')->get(['id', 'user_id']),
        ]);
    }

    /**
     * Edits the operational side of a subscription — plan/domain/server/
     * status/dates/advisor/notes. Deliberately separate from the
     * underlying ServiceOrder's own status (payment/fulfillment), which
     * staff manage from the regular Service Orders module — this is
     * "is the hosting account itself active", not "was it paid for".
     */
    public function update(Request $request, HostingSubscription $hostingService): RedirectResponse
    {
        $validated = $request->validate([
            'advisor_id' => ['nullable', Rule::exists('advisors', 'id')],
            'hosting_plan' => ['nullable', 'string', 'max:255'],
            'domain' => ['nullable', 'string', 'max:255'],
            'server' => ['nullable', 'string', 'max:255'],
            'status' => ['required', Rule::in(HostingSubscription::STATUSES)],
            'starts_at' => ['nullable', 'date'],
            'renews_at' => ['nullable', 'date'],
            'auto_renew' => ['boolean'],
            'notes' => ['nullable', 'string'],
        ]);

        $hostingService->update($validated);

        return back();
    }

    /**
     * Renew — extends renews_at by 12 months from whichever is later,
     * the current renews_at or today, and marks the subscription active.
     * Mirrors Admin\VirtualAddressOrderController::renew()'s anchor
     * logic. 12 months flat rather than reading a billing-cycle field:
     * hosting_plan here is a free string (Basic/Standard/Business) with
     * no encoded cycle, unlike Package::billing_cycle elsewhere — add a
     * cycle column if a shorter renewal period is ever needed.
     */
    public function renew(HostingSubscription $hostingService): RedirectResponse
    {
        $anchor = ($hostingService->renews_at && $hostingService->renews_at->isFuture())
            ? $hostingService->renews_at
            : Carbon::now();

        $hostingService->update([
            'starts_at' => $hostingService->starts_at ?? now()->toDateString(),
            'renews_at' => $anchor->copy()->addYear()->toDateString(),
            'status' => 'active',
        ]);

        return back();
    }

    /**
     * Staff-created subscription for a client onboarded outside the
     * order wizard (e.g. migrated from an old host) — service_order_id
     * stays null, same as any other manually-entered record.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'client_id' => ['required', Rule::exists('clients', 'id')],
            'advisor_id' => ['nullable', Rule::exists('advisors', 'id')],
            'hosting_plan' => ['nullable', 'string', 'max:255'],
            'domain' => ['nullable', 'string', 'max:255'],
            'server' => ['nullable', 'string', 'max:255'],
            'status' => ['required', Rule::in(HostingSubscription::STATUSES)],
            'starts_at' => ['nullable', 'date'],
            'renews_at' => ['nullable', 'date'],
            'auto_renew' => ['boolean'],
            'notes' => ['nullable', 'string'],
        ]);

        $subscription = HostingSubscription::create($validated);

        return redirect()->route('admin.hosting-services.show', $subscription);
    }

    public function destroy(HostingSubscription $hostingService): RedirectResponse
    {
        $hostingService->delete();

        return redirect()->route('admin.hosting-services.index');
    }
}
