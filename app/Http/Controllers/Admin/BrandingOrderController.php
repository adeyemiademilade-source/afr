<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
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
 * Admin's specialized "Branding" view over the unified service-orders
 * module — branding_orders/BrandingOrder has been retired entirely (see
 * the service-order unification design doc). This queries ServiceOrder
 * scoped to services whose ServiceType slug is 'branding', and reads/
 * writes what used to be dedicated columns (brief, revisions, due date,
 * the richer workflow status) through service_orders.details instead.
 *
 * The nav entry and page stay separate from the generic admin
 * service-orders module by design — same data, specialized view.
 */
class BrandingOrderController extends Controller
{
    private const TYPE_SLUG = 'branding';

    /**
     * Richer workflow states than service_orders.status's coarse
     * 4-value enum supports — stored at details.sub_status, not the
     * top-level column. Any of these other than pending_payment/
     * cancelled collapses to 'in_progress' at the top level, since
     * payment-gating logic elsewhere only understands the 4-value enum.
     */
    public const SUB_STATUSES = ['in_progress', 'in_review', 'revision_requested', 'approved', 'delivered'];

    private function baseQuery()
    {
        return ServiceOrder::query()
            ->whereHas('service.serviceType', fn ($q) => $q->where('slug', self::TYPE_SLUG));
    }

    public function index(Request $request): Response
    {
        $orders = $this->baseQuery()
            ->with(['client:id,name', 'advisor.user:id,name', 'service:id,name,price'])
            // Rich statuses (in_review, revision_requested, approved,
            // delivered) live at details.sub_status, never the top-level
            // column — filtering by those against 'status' would always
            // return zero rows, since every non-coarse order sits at
            // status='in_progress' regardless of its actual sub_status.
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

        // Same direct job_assignments lookup pattern the old controller
        // used — assignable_type is now ServiceOrder::class for every
        // order type, not a per-legacy-model class.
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

        return Inertia::render('admin/branding-orders/Index', [
            'orders' => $orders,
            'filters' => $request->only(['status']),
            'clients' => Client::orderBy('name')->get(['id', 'name']),
            'engagements' => Engagement::orderBy('reference')->get(['id', 'reference', 'client_id']),
            'services' => Service::whereHas('serviceType', fn ($q) => $q->where('slug', self::TYPE_SLUG))
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'price']),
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
            'brief' => ['nullable', 'string'],
            'due_date' => ['nullable', 'date'],
        ]);

        $service = Service::findOrFail($validated['service_id']);

        ServiceOrder::create([
            'client_id' => $validated['client_id'],
            'engagement_id' => $validated['engagement_id'] ?? null,
            'service_id' => $service->id,
            'status' => 'pending_payment',
            'amount' => $service->price,
            'paid' => false,
            'details' => [
                'brief' => $validated['brief'] ?? null,
                'due_date' => $validated['due_date'] ?? null,
                'revisions_included' => 2,
                'revisions_used' => 0,
            ],
        ]);

        return back()->with('status', 'Branding order created.');
    }

    public function update(Request $request, ServiceOrder $brandingOrder): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'in:pending_payment,' . implode(',', self::SUB_STATUSES) . ',cancelled'],
            'advisor_id' => ['sometimes', 'nullable', 'exists:advisors,id'],
            'notes' => ['sometimes', 'nullable', 'string'],
        ]);

        $details = $brandingOrder->details ?? [];

        if (isset($validated['status'])) {
            $subStatus = $validated['status'];
            $details['sub_status'] = $subStatus;

            if ($subStatus === 'revision_requested') {
                $details['revisions_used'] = ($details['revisions_used'] ?? 0) + 1;
            }

            if ($subStatus === 'delivered' && empty($details['delivered_at'])) {
                $details['delivered_at'] = now()->toDateTimeString();
            }

            $validated['status'] = in_array($subStatus, ['pending_payment', 'cancelled'], true)
                ? $subStatus
                : 'in_progress';
        }

        $brandingOrder->update([...$validated, 'details' => $details]);

        return back()->with('status', 'Branding order updated.');
    }

    public function destroy(ServiceOrder $brandingOrder): RedirectResponse
    {
        $brandingOrder->delete();

        return back()->with('status', 'Branding order removed.');
    }
}