<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Concerns\GuardsVendorMutations;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\Location;
use App\Models\Service;
use App\Models\ServiceOrder;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Admin's specialized "Virtual Address" view over the unified
 * service-orders module — virtual_address_orders/VirtualAddressOrder has
 * been retired entirely. Scoped to services whose ServiceType slug is
 * 'virtual-address'; plan/location_id/dates/auto_renew/mail_forwarding
 * now live in service_orders.details. Location itself is unaffected —
 * it's still a real table/model, just referenced via
 * details.location_id instead of a dedicated FK column.
 */
class VirtualAddressOrderController extends Controller
{
    use GuardsVendorMutations;

    private const TYPE_SLUG = 'virtual-address';

    public const SUB_STATUSES = ['active', 'expiring_soon', 'expired'];

    /**
     * Mirrors the old VirtualAddressOrderSeeder::planMonths() — plan is
     * now a details.plan string rather than an enum column, but the
     * lengths themselves haven't changed.
     */
    private function planMonths(string $plan): int
    {
        return match ($plan) {
            'monthly' => 1,
            'quarterly' => 3,
            default => 12,
        };
    }

    private function baseQuery()
    {
        return ServiceOrder::query()
            ->whereHas('service.serviceType', fn ($q) => $q->where('slug', self::TYPE_SLUG));
    }

    /**
     * Location is no longer a direct relation on the order row (it's
     * details.location_id), so it's attached manually here rather than
     * via eager-loading — same shape the frontend previously received
     * from the real location() BelongsTo.
     */
    private function attachLocation(ServiceOrder $order): ServiceOrder
    {
        $locationId = $order->details['location_id'] ?? null;
        $order->setAttribute('location', $locationId ? Location::find($locationId) : null);

        return $order;
    }

    public function index(Request $request): Response
    {
        $this->denyVendor();

        $orders = $this->baseQuery()
            ->with(['client:id,name', 'service:id,name,price'])
            ->when($request->filled('status'), function ($query) use ($request) {
                $status = $request->string('status')->toString();

                if (in_array($status, self::SUB_STATUSES, true)) {
                    $query->where('details->sub_status', $status);
                } else {
                    $query->where('status', $status);
                }
            })
            ->latest()
            ->paginate($request->integer('per_page', 25))
            ->withQueryString();

        $orders->getCollection()->transform(fn ($order) => $this->attachLocation($order));

        // Deliberately unfiltered by status — these summarize the whole
        // book, not just whatever the status filter currently shows.
        // Sub-status counts read details->sub_status via a JSON path
        // where clause, since active/expiring_soon/expired no longer
        // live in the top-level status column.
        $stats = [
            'total' => $this->baseQuery()->count(),
            'active' => $this->baseQuery()->where('details->sub_status', 'active')->count(),
            'expiring_soon' => $this->baseQuery()->where('details->sub_status', 'expiring_soon')->count(),
            'expired' => $this->baseQuery()->where('details->sub_status', 'expired')->count(),
            'revenue' => (float) $this->baseQuery()->where('paid', true)->sum('amount'),
        ];

        return Inertia::render('admin/virtual-address/Index', [
            'orders' => $orders,
            'stats' => $stats,
            'filters' => $request->only(['status']),
            'clients' => Client::orderBy('name')->get(['id', 'name']),
            'engagements' => Engagement::orderBy('reference')->get(['id', 'reference', 'client_id']),
            'services' => Service::whereHas('serviceType', fn ($q) => $q->where('slug', self::TYPE_SLUG))
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'price']),
            'locations' => Location::where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'address_line', 'city', 'state']),
        ]);
    }

    public function show(ServiceOrder $virtualAddressOrder): Response
    {
        $this->assertVendorOwnsRecord($virtualAddressOrder);

        $virtualAddressOrder->load(['client', 'engagement', 'advisor', 'service']);
        $this->attachLocation($virtualAddressOrder);

        return Inertia::render('admin/virtual-address/Show', [
            'order' => $virtualAddressOrder,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->denyVendor();

        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'engagement_id' => ['nullable', 'exists:engagements,id'],
            'advisor_id' => ['nullable', 'exists:advisors,id'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'service_id' => [
                'required',
                Rule::exists('services', 'id')->where(fn ($q) =>
                    $q->whereHas('serviceType', fn ($q2) => $q2->where('slug', self::TYPE_SLUG))
                ),
            ],
            'plan' => ['required', 'in:monthly,quarterly,annual'],
            'mail_forwarding_enabled' => ['boolean'],
            'auto_renew' => ['boolean'],
        ]);

        $service = Service::findOrFail($validated['service_id']);

        // No manual reference generation needed — ServiceOrder already
        // generates SVO-### via HasReference, unlike the old
        // VirtualAddressOrder::nextReference() this replaces.
        ServiceOrder::create([
            'client_id' => $validated['client_id'],
            'engagement_id' => $validated['engagement_id'] ?? null,
            'advisor_id' => $validated['advisor_id'] ?? null,
            'service_id' => $service->id,
            'status' => 'pending_payment',
            'amount' => $service->price,
            'paid' => false,
            'details' => [
                'plan' => $validated['plan'],
                'location_id' => $validated['location_id'] ?? null,
                'mail_forwarding_enabled' => $validated['mail_forwarding_enabled'] ?? false,
                'auto_renew' => $validated['auto_renew'] ?? false,
            ],
        ]);

        return back();
    }

    public function update(Request $request, ServiceOrder $virtualAddressOrder): RedirectResponse
    {
        $this->assertVendorOwnsRecord($virtualAddressOrder);

        $validated = $request->validate([
            'status' => ['sometimes', 'required', 'in:pending_payment,' . implode(',', self::SUB_STATUSES) . ',cancelled'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'auto_renew' => ['boolean'],
            'mail_forwarding_enabled' => ['boolean'],
        ]);

        $details = $virtualAddressOrder->details ?? [];
        $topLevel = [];

        foreach (['location_id', 'start_date', 'end_date', 'auto_renew', 'mail_forwarding_enabled'] as $key) {
            if (array_key_exists($key, $validated)) {
                $details[$key] = $validated[$key];
            }
        }

        if (isset($validated['status'])) {
            $details['sub_status'] = $validated['status'];
            $topLevel['status'] = in_array($validated['status'], ['pending_payment', 'cancelled'], true)
                ? $validated['status']
                : 'in_progress';
        }

        $virtualAddressOrder->update([...$topLevel, 'details' => $details]);

        return back();
    }

    public function destroy(ServiceOrder $virtualAddressOrder): RedirectResponse
    {
        $this->denyVendor();

        $virtualAddressOrder->delete();

        return back();
    }

    /**
     * Renew — extends end_date by one plan period from whichever is
     * later, the current end_date or today, and marks the order
     * active/paid again. Same logic as the retired controller's
     * renew(), just reading/writing details instead of columns.
     */
    public function renew(ServiceOrder $virtualAddressOrder): RedirectResponse
    {
        $this->assertVendorOwnsRecord($virtualAddressOrder);

        $details = $virtualAddressOrder->details ?? [];
        $months = $this->planMonths($details['plan'] ?? 'annual');

        $currentEnd = ! empty($details['end_date']) ? Carbon::parse($details['end_date']) : null;
        $anchor = ($currentEnd && $currentEnd->isFuture()) ? $currentEnd : now();

        $details['start_date'] = $details['start_date'] ?? now()->toDateString();
        $details['end_date'] = $anchor->copy()->addMonths($months)->toDateString();
        $details['sub_status'] = 'active';

        $virtualAddressOrder->update([
            'status' => 'in_progress',
            'paid' => true,
            'details' => $details,
        ]);

        return back();
    }
}