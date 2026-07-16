<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\Location;
use App\Models\Package;
use App\Models\VirtualAddressOrder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class VirtualAddressOrderController extends Controller
{
    /**
     * Plan length in months, keyed by billing_cycle / plan enum value.
     * Mirrors VirtualAddressOrderSeeder::planMonths().
     */
    private function planMonths(string $billingCycle): int
    {
        return match ($billingCycle) {
            'monthly' => 1,
            'quarterly' => 3,
            default => 12,
        };
    }

    /**
     * Display a listing of virtual address orders.
     */
    public function index(Request $request): Response
    {
        $orders = VirtualAddressOrder::query()
            ->with(['client:id,name', 'location:id,name,city,state', 'package:id,name,billing_cycle'])
            ->when($request->filled('status'), fn ($query) => $query->where('status', $request->string('status')))
            ->latest()
            ->paginate($request->integer('per_page', 25))
            ->withQueryString();

        // Deliberately unfiltered by status — these summarize the whole
        // book, not just whatever the status filter currently shows.
        $stats = [
            'total' => VirtualAddressOrder::count(),
            'active' => VirtualAddressOrder::where('status', 'active')->count(),
            'expiring_soon' => VirtualAddressOrder::where('status', 'expiring_soon')->count(),
            'expired' => VirtualAddressOrder::where('status', 'expired')->count(),
            'revenue' => (float) VirtualAddressOrder::where('paid', true)->sum('amount'),
        ];

        return Inertia::render('admin/virtual-address/Index', [
            'orders' => $orders,
            'stats' => $stats,
            'filters' => $request->only(['status']),
            'clients' => Client::orderBy('name')->get(['id', 'name']),
            'engagements' => Engagement::orderBy('reference')->get(['id', 'reference', 'client_id']),
            'packages' => Package::where('service_type', 'virtual_address')
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'price', 'billing_cycle']),
            'locations' => Location::where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'address_line', 'city', 'state']),
        ]);
    }

    /**
     * Display a single virtual address order.
     */
    public function show(VirtualAddressOrder $virtualAddressOrder): Response
    {
        $virtualAddressOrder->load([
            'client',
            'engagement',
            'advisor',
            'location',
            'package',
        ]);

        return Inertia::render('admin/virtual-address/Show', [
            'order' => $virtualAddressOrder,
        ]);
    }

    /**
     * Store a newly created virtual address order.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'engagement_id' => ['nullable', 'exists:engagements,id'],
            'advisor_id' => ['nullable', 'exists:advisors,id'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'package_id' => ['required', 'exists:packages,id'],
            'mail_forwarding_enabled' => ['boolean'],
            'auto_renew' => ['boolean'],
        ]);

        $package = Package::findOrFail($validated['package_id']);

        VirtualAddressOrder::create([
            'reference' => $this->nextReference(),
            'client_id' => $validated['client_id'],
            'engagement_id' => $validated['engagement_id'] ?? null,
            'advisor_id' => $validated['advisor_id'] ?? null,
            'location_id' => $validated['location_id'] ?? null,
            'package_id' => $package->id,
            'plan' => $package->billing_cycle,
            'status' => 'pending_payment',
            'mail_forwarding_enabled' => $validated['mail_forwarding_enabled'] ?? false,
            'amount' => $package->price,
            'paid' => false,
            'auto_renew' => $validated['auto_renew'] ?? false,
        ]);

        return back();
    }

    /**
     * Update the specified virtual address order.
     */
    public function update(Request $request, VirtualAddressOrder $virtualAddressOrder): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'required', 'in:pending_payment,active,expiring_soon,expired,cancelled'],
            'location_id' => ['nullable', 'exists:locations,id'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'auto_renew' => ['boolean'],
            'mail_forwarding_enabled' => ['boolean'],
        ]);

        $virtualAddressOrder->update($validated);

        return back();
    }

    /**
     * Remove the specified virtual address order.
     */
    public function destroy(VirtualAddressOrder $virtualAddressOrder): RedirectResponse
    {
        $virtualAddressOrder->delete();

        return back();
    }

    /**
     * Renew a virtual address order — extends end_date by one plan period
     * from whichever is later, the current end_date or today, and marks
     * the order active/paid again.
     */
    public function renew(VirtualAddressOrder $virtualAddressOrder): RedirectResponse
    {
        $months = $this->planMonths($virtualAddressOrder->plan);
        $anchor = $virtualAddressOrder->end_date && $virtualAddressOrder->end_date->isFuture()
            ? $virtualAddressOrder->end_date
            : now();

        $virtualAddressOrder->update([
            'start_date' => $virtualAddressOrder->start_date ?? now(),
            'end_date' => $anchor->copy()->addMonths($months),
            'status' => 'active',
            'paid' => true,
        ]);

        return back();
    }

    /**
     * Next sequential VAD-### reference.
     */
    private function nextReference(): string
    {
        $last = VirtualAddressOrder::withTrashed()->max('id') ?? 0;

        return sprintf('VAD-%03d', $last + 1);
    }
}
