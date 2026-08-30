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
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Admin's specialized "Digital Marketing" view over the unified
 * service-orders module — digital_marketing_orders/DigitalMarketingOrder
 * has been retired entirely. Scoped to services whose ServiceType slug
 * is 'digital-marketing'; scope/billing_cycle/dates now live in
 * service_orders.details rather than dedicated columns.
 */
class DigitalMarketingOrderController extends Controller
{
    private const TYPE_SLUG = 'digital-marketing';

    /**
     * Richer workflow states than service_orders.status's coarse
     * 4-value enum. 'completed' is deliberately also a valid top-level
     * status value, so it passes through unmapped below; the others
     * collapse to 'in_progress' at the top level.
     */
    public const SUB_STATUSES = ['onboarding', 'in_progress', 'paused', 'completed'];

    private function baseQuery()
    {
        return ServiceOrder::query()
            ->whereHas('service.serviceType', fn ($q) => $q->where('slug', self::TYPE_SLUG));
    }

    public function index(Request $request): Response
    {
        $orders = $this->baseQuery()
            ->with(['client:id,name', 'advisor.user:id,name', 'service:id,name,price'])
            // 'completed' is in SUB_STATUSES but also a valid top-level
            // value — routed to the JSON path here anyway since
            // update() always keeps details.sub_status in sync with it,
            // so the filter still matches correctly either way.
            ->when($request->string('status')->toString(), function ($q, $status) {
                if (in_array($status, self::SUB_STATUSES, true)) {
                    $q->where('details->sub_status', $status);
                } else {
                    $q->where('status', $status);
                }
            })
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

        return Inertia::render('admin/digital-marketing/Index', [
            'orders' => $orders,
            'filters' => $request->only(['status']),
            'clients' => Client::orderBy('name')->get(['id', 'name']),
            'engagements' => Engagement::orderBy('reference')->get(['id', 'reference', 'client_id']),
            'services' => Service::whereHas('serviceType', fn ($q) => $q->where('slug', self::TYPE_SLUG))
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'price']),
            'advisors' => Advisor::with('user:id,name')
                ->get(['id', 'user_id', 'title'])
                ->map(fn ($a) => ['id' => $a->id, 'user' => $a->user, 'title' => $a->title])
                ->values(),
            'vendors' => Vendor::where('is_active', true)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'engagement_id' => ['nullable', 'exists:engagements,id'],
            'service_id' => [
                'required',
                Rule::exists('services', 'id')->where(fn ($q) =>
                    $q->whereHas('serviceType', fn ($q2) => $q2->where('slug', self::TYPE_SLUG))
                ),
            ],
            'billing_cycle' => ['nullable', 'in:one_time,monthly,quarterly'],
            'scope' => ['nullable', 'string'],
        ]);

        $service = Service::findOrFail($validated['service_id']);
        $billingCycle = $validated['billing_cycle'] ?? 'monthly';

        ServiceOrder::create([
            'client_id' => $validated['client_id'],
            'engagement_id' => $validated['engagement_id'] ?? null,
            'service_id' => $service->id,
            'status' => 'pending_payment',
            'amount' => $service->price,
            'paid' => false,
            'details' => [
                'scope' => $validated['scope'] ?? null,
                'billing_cycle' => $billingCycle,
                'start_date' => now()->toDateString(),
                'end_date' => $billingCycle === 'one_time' ? null : now()->addMonth()->toDateString(),
            ],
        ]);

        return back()->with('status', 'Digital marketing order created.');
    }

    public function update(Request $request, ServiceOrder $digitalMarketingOrder): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'in:pending_payment,' . implode(',', self::SUB_STATUSES) . ',cancelled'],
            'advisor_id' => ['sometimes', 'nullable', 'exists:advisors,id'],
            'scope' => ['sometimes', 'nullable', 'string'],
            'notes' => ['sometimes', 'nullable', 'string'],
        ]);

        $details = $digitalMarketingOrder->details ?? [];

        if (array_key_exists('scope', $validated)) {
            $details['scope'] = $validated['scope'];
            unset($validated['scope']);
        }

        if (isset($validated['status'])) {
            $details['sub_status'] = $validated['status'];
            $validated['status'] = in_array($validated['status'], ['pending_payment', 'cancelled', 'completed'], true)
                ? $validated['status']
                : 'in_progress';
        }

        $digitalMarketingOrder->update([...$validated, 'details' => $details]);

        return back()->with('status', 'Digital marketing order updated.');
    }

    public function destroy(ServiceOrder $digitalMarketingOrder): RedirectResponse
    {
        $digitalMarketingOrder->delete();

        return back()->with('status', 'Digital marketing order removed.');
    }
}