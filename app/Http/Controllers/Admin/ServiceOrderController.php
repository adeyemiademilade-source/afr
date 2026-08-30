<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\JobAssignment;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Models\Vendor;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class ServiceOrderController extends Controller
{
    public function index(Request $request): Response
    {
        $orders = ServiceOrder::query()
            ->with(['client:id,name', 'advisor.user:id,name', 'service:id,name,price'])
            ->when($request->string('status')->toString(), fn ($q, $status) =>
                $q->where('status', $status)
            )
            ->latest()
            ->paginate(20)
            ->withQueryString();

        $assignments = JobAssignment::where('assignable_type', ServiceOrder::class)
            ->whereIn('assignable_id', $orders->pluck('id'))
            ->with('vendor:id,name')
            ->latest()
            ->get()
            ->unique('assignable_id')
            ->keyBy('assignable_id');

        $orders->getCollection()->transform(function ($order) use ($assignments) {
            $order->vendor_assignment = $assignments->get($order->id);
            return $order;
        });

        return Inertia::render('admin/service-orders/Index', [
            'orders' => $orders,
            'filters' => $request->only(['status']),
            'clients' => Client::orderBy('name')->get(['id', 'name']),
            'engagements' => Engagement::orderBy('reference')->get(['id', 'reference', 'client_id']),
            'services' => Service::where('is_active', true)->orderBy('name')->get(['id', 'name', 'price']),
            'vendors' => Vendor::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'advisors' => $this->advisorOptions(),
        ]);
    }

    /**
     * A single order's full detail, plus the same vendor/advisor option
     * lists the index modals use, so the show page can offer the same
     * assignment actions without a round trip back to the index.
     */
    public function show(Request $request, ServiceOrder $serviceOrder): Response
    {
        $serviceOrder->load([
            'client:id,name',
            'advisor.user:id,name',
            'service',
            'engagement:id,reference',
            'payments',
            // Documents attached at wizard submission (required slots +
            // client-added extras) or afterward via the order's own
            // upload flow — 'documents' is the polymorphic morphMany
            // added to ServiceOrder this session (see the service-order
            // unification design doc).
            'documents',
        ]);

        $serviceOrder->vendor_assignment = JobAssignment::where('assignable_type', ServiceOrder::class)
            ->where('assignable_id', $serviceOrder->id)
            ->with('vendor:id,name')
            ->latest()
            ->first();

        return Inertia::render('admin/service-orders/Show', [
            'order' => $serviceOrder,
            'vendors' => Vendor::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'advisors' => $this->advisorOptions(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'engagement_id' => ['nullable', 'exists:engagements,id'],
            'advisor_id' => ['nullable', 'exists:advisors,id'],
            'service_id' => ['required', 'exists:services,id'],
            'notes' => ['nullable', 'string'],
        ]);

        $service = Service::findOrFail($validated['service_id']);

        ServiceOrder::create([
            ...$validated,
            'status' => 'pending_payment',
            'amount' => $service->price,
            'paid' => false,
        ]);

        return back()->with('status', 'Service order created.');
    }

    public function update(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'in:pending_payment,in_progress,completed,cancelled'],
            'advisor_id' => ['sometimes', 'nullable', 'exists:advisors,id'],
            'notes' => ['sometimes', 'nullable', 'string'],
            // Set once an order placed against a variable-price service
            // (amount was null at creation — see store()) has been
            // assessed and quoted. Once set it can still be adjusted, but
            // this endpoint never nulls it back out.
            'amount' => ['sometimes', 'numeric', 'min:0'],
        ]);

        $serviceOrder->update($validated);

        return back()->with('status', 'Service order updated.');
    }

    public function destroy(ServiceOrder $serviceOrder): RedirectResponse
    {
        $serviceOrder->delete();

        return back()->with('status', 'Service order removed.');
    }

    /**
     * Flattened { id, name } list for the advisor selects — the index
     * and show pages bind directly to advisor_id, so there's no need to
     * push the nested advisor->user relation into every prop.
     */
    private function advisorOptions()
    {
        return Advisor::with('user:id,name')
            ->get(['id', 'user_id'])
            ->map(fn ($advisor) => [
                'id' => $advisor->id,
                'name' => $advisor->user?->name ?? 'Unknown',
            ])
            ->values();
    }
}