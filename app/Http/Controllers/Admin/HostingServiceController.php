<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Concerns\GuardsVendorMutations;
use App\Models\Advisor;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\Service;
use App\Models\ServiceOrder;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Admin's specialized "Hosting Services" view over the unified
 * service-orders module — same pattern as Admin\BrandingOrderController:
 * no dedicated table, this queries ServiceOrder scoped to the hosting
 * Service rows and reads/writes hosting-specific fields (domain, server,
 * renewal date, subscription status) through service_orders.details.
 *
 * Scoped by SERVICE_SLUGS, not a ServiceType slug like branding's
 * TYPE_SLUG — 'domain-hosting' also covers Domain Name Registration,
 * Website Development, and Google Workspace/M365 Email, which aren't
 * hosting. See ServiceSeeder's hosting-tiers block for what these four
 * slugs are.
 */
class HostingServiceController extends Controller
{
    use GuardsVendorMutations;

    private const SERVICE_SLUGS = [
        'standard-web-hosting',
        'basic-hosting',
        'standard-hosting',
        'business-hosting',
    ];

    /**
     * Richer lifecycle states than service_orders.status's coarse
     * 4-value enum supports — stored at details.sub_status, not the top-
     * level column, same collapse rule as BrandingOrderController::
     * SUB_STATUSES: anything other than pending_payment/cancelled
     * collapses to 'in_progress' at the top level.
     */
    public const SUB_STATUSES = ['active', 'suspended', 'expired'];

    private function baseQuery()
    {
        return ServiceOrder::query()
            ->whereHas('service', fn ($q) => $q->whereIn('slug', self::SERVICE_SLUGS));
    }

    public function index(Request $request): Response
    {
        // Whole-book listing across every client — see
        // VendorJobController for the vendor's own scoped equivalent.
        $this->denyVendor();

        $orders = $this->baseQuery()
            ->with(['client:id,name', 'advisor.user:id,name', 'service:id,name,price'])
            // Same reasoning as BrandingOrderController::index() — rich
            // statuses live at details.sub_status, never the top-level
            // column, so filtering by those against 'status' would
            // always return zero rows.
            ->when($request->string('status')->toString(), function ($q, $status) {
                if (in_array($status, self::SUB_STATUSES, true)) {
                    $q->where('details->sub_status', $status);
                } else {
                    $q->where('status', $status);
                }
            })
            ->when($request->string('search')->toString(), function ($q, $term) {
                $q->where(function ($q) use ($term) {
                    $q->where('reference', 'like', "%{$term}%")
                        ->orWhere('details->domain', 'like', "%{$term}%")
                        ->orWhereHas('client', fn ($c) => $c->where('name', 'like', "%{$term}%"));
                });
            })
            ->latest()
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('admin/hosting-services/Index', [
            'orders' => $orders,
            'filters' => $request->only(['status', 'search']),
            'clients' => Client::orderBy('name')->get(['id', 'name']),
            'advisors' => Advisor::with('user:id,name')->get(['id', 'user_id']),
            'engagements' => Engagement::orderBy('reference')->get(['id', 'reference', 'client_id']),
            'services' => Service::whereIn('slug', self::SERVICE_SLUGS)
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'price']),
            'stats' => [
                'active' => (clone $this->baseQuery())->where('details->sub_status', 'active')->count(),
                'pending' => (clone $this->baseQuery())->where('status', 'pending_payment')->count(),
                'renewing_soon' => (clone $this->baseQuery())
                    ->where('details->sub_status', 'active')
                    ->whereNotNull('details->renews_at')
                    ->whereBetween('details->renews_at', [now()->toDateString(), now()->addDays(7)->toDateString()])
                    ->count(),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->denyVendor();

        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'engagement_id' => ['nullable', 'exists:engagements,id'],
            'service_id' => [
                'required',
                Rule::exists('services', 'id')->where(fn ($q) => $q->whereIn('slug', self::SERVICE_SLUGS)),
            ],
            'domain' => ['nullable', 'string', 'max:255'],
            'server' => ['nullable', 'string', 'max:255'],
            'renews_at' => ['nullable', 'date'],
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
                'domain' => $validated['domain'] ?? null,
                'server' => $validated['server'] ?? null,
                'renews_at' => $validated['renews_at'] ?? null,
                'auto_renew' => true,
            ],
        ]);

        return back()->with('status', 'Hosting order created.');
    }

    public function update(Request $request, ServiceOrder $hostingService): RedirectResponse
    {
        $this->assertVendorOwnsRecord($hostingService);

        $validated = $request->validate([
            'status' => ['sometimes', 'in:pending_payment,' . implode(',', self::SUB_STATUSES) . ',cancelled'],
            'advisor_id' => ['sometimes', 'nullable', 'exists:advisors,id'],
            'domain' => ['sometimes', 'nullable', 'string', 'max:255'],
            'server' => ['sometimes', 'nullable', 'string', 'max:255'],
            'renews_at' => ['sometimes', 'nullable', 'date'],
            'auto_renew' => ['sometimes', 'boolean'],
            'notes' => ['sometimes', 'nullable', 'string'],
        ]);

        $validated = $this->stripVendorRestrictedFields($validated, ['advisor_id']);

        $details = $hostingService->details ?? [];

        foreach (['domain', 'server', 'renews_at', 'auto_renew'] as $key) {
            if (array_key_exists($key, $validated)) {
                $details[$key] = $validated[$key];
                unset($validated[$key]);
            }
        }

        if (isset($validated['status'])) {
            $subStatus = $validated['status'];
            $details['sub_status'] = $subStatus;

            $validated['status'] = in_array($subStatus, ['pending_payment', 'cancelled'], true)
                ? $subStatus
                : 'in_progress';
        }

        $hostingService->update([...$validated, 'details' => $details]);

        return back()->with('status', 'Hosting order updated.');
    }

    /**
     * Renew — extends details.renews_at by 12 months from whichever is
     * later, the current renews_at or today, and marks the order active.
     * The service purchased is a flat annual SKU with no encoded billing
     * cycle, so 12 months flat rather than reading one.
     */
    public function renew(ServiceOrder $hostingService): RedirectResponse
    {
        $this->assertVendorOwnsRecord($hostingService);

        $details = $hostingService->details ?? [];
        $currentRenewsAt = ! empty($details['renews_at']) ? Carbon::parse($details['renews_at']) : null;

        $anchor = ($currentRenewsAt && $currentRenewsAt->isFuture()) ? $currentRenewsAt : Carbon::now();

        $details['renews_at'] = $anchor->copy()->addYear()->toDateString();
        $details['sub_status'] = 'active';

        $hostingService->update([
            'status' => 'in_progress',
            'details' => $details,
        ]);

        return back()->with('status', 'Hosting order renewed.');
    }

    public function destroy(ServiceOrder $hostingService): RedirectResponse
    {
        $this->denyVendor();

        $hostingService->delete();

        return back()->with('status', 'Hosting order removed.');
    }
}
