<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Concerns\InitializesPaystackPayment;
use App\Http\Controllers\Controller;
use App\Models\Engagement;
use App\Models\Package;
use App\Models\VirtualAddressOrder;
use App\Services\PaystackService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class VirtualAddressOrderController extends Controller
{
    use InitializesPaystackPayment;

    public function __construct(protected PaystackService $paystack) {}

    /**
     * Display the authenticated client's virtual address orders.
     */
    public function index(Request $request): Response
    {
        $client = $this->client($request);

        $orders = VirtualAddressOrder::query()
            ->where('client_id', $client->id)
            ->with(['location:id,name,city,state', 'package:id,name,billing_cycle'])
            ->when($request->filled('status'), fn ($query) => $query->where('status', $request->string('status')))
            ->latest()
            ->paginate($request->integer('per_page', 10))
            ->withQueryString();

        $stats = [
            'total' => VirtualAddressOrder::where('client_id', $client->id)->count(),
            'active' => VirtualAddressOrder::where('client_id', $client->id)->where('status', 'active')->count(),
            'expiring_soon' => VirtualAddressOrder::where('client_id', $client->id)->where('status', 'expiring_soon')->count(),
            'next_end_date' => VirtualAddressOrder::where('client_id', $client->id)
                ->whereIn('status', ['active', 'expiring_soon'])
                ->orderBy('end_date')
                ->value('end_date'),
        ];

        return Inertia::render('client/virtual-address/Index', [
            'orders' => $orders,
            'stats' => $stats,
            'filters' => $request->only(['status']),
            'engagements' => Engagement::where('client_id', $client->id)->orderBy('reference')->get(['id', 'reference']),
            'packages' => Package::where('service_type', 'virtual_address')
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'price', 'billing_cycle']),
        ]);
    }

    /**
     * Display a single virtual address order belonging to the client.
     */
    public function show(Request $request, VirtualAddressOrder $virtualAddressOrder): Response
    {
        $this->authorizeOwnership($request, $virtualAddressOrder);

        $virtualAddressOrder->load(['engagement', 'advisor', 'location', 'package', 'payments']);

        return Inertia::render('client/virtual-address/Show', [
            'order' => $virtualAddressOrder,
        ]);
    }

    /**
     * Request a new virtual address order. Created as pending_payment —
     * an advisor assigns the physical location once payment is confirmed,
     * same as the admin-side flow.
     */
    public function store(Request $request): RedirectResponse|HttpResponse
    {
        $client = $this->client($request);

        $validated = $request->validate([
            'engagement_id' => ['nullable', 'exists:engagements,id'],
            'package_id' => ['required', 'exists:packages,id'],
            'mail_forwarding_enabled' => ['boolean'],
            'auto_renew' => ['boolean'],
            'pay_now' => ['boolean'],
        ]);

        // Guard against a client passing someone else's engagement_id.
        if (! empty($validated['engagement_id'])) {
            $owns = Engagement::where('id', $validated['engagement_id'])
                ->where('client_id', $client->id)
                ->exists();

            abort_unless($owns, 403);
        }

        $package = Package::where('service_type', 'virtual_address')->findOrFail($validated['package_id']);

        $order = VirtualAddressOrder::create([
            'reference' => $this->nextReference(),
            'client_id' => $client->id,
            'engagement_id' => $validated['engagement_id'] ?? null,
            'package_id' => $package->id,
            'plan' => $package->billing_cycle,
            'status' => 'pending_payment',
            'mail_forwarding_enabled' => $validated['mail_forwarding_enabled'] ?? false,
            'amount' => $package->price,
            'paid' => false,
            'auto_renew' => $validated['auto_renew'] ?? false,
        ]);

        // The public virtual-address CTA modal creates the order and pays
        // for it in one request — unlike the portal page, it has nowhere
        // to redirect back to mid-flow, so it flags pay_now instead of
        // relying on a second visit to
        // PaystackPaymentController::initialize().
        if ($request->boolean('pay_now')) {
            return $this->initializePaystackPayment($request, $order, 'virtual-address-order');
        }

        return back();
    }

    /**
     * Request a renewal for an order that's expiring soon or expired.
     *
     * Unlike the admin-side renew() action, this does NOT extend end_date
     * or mark the order paid — a client can't self-confirm their own
     * payment. It flips the order to pending_payment so it surfaces in the
     * admin payments queue for confirmation, same as any other purchase.
     */
    public function requestRenewal(Request $request, VirtualAddressOrder $virtualAddressOrder): RedirectResponse
    {
        $this->authorizeOwnership($request, $virtualAddressOrder);

        abort_unless(
            in_array($virtualAddressOrder->status, ['expiring_soon', 'expired'], true),
            422,
            'This order is not eligible for renewal yet.'
        );

        $virtualAddressOrder->update([
            'status' => 'pending_payment',
            'paid' => false,
        ]);

        return back();
    }

    /**
     * Resolve the authenticated user's client record.
     */
    private function client(Request $request)
    {
        return $request->user()->client()->firstOrFail();
    }

    /**
     * Abort with a 403 if the order doesn't belong to the current client.
     */
    private function authorizeOwnership(Request $request, VirtualAddressOrder $virtualAddressOrder): void
    {
        abort_unless($virtualAddressOrder->client_id === $this->client($request)->id, 403);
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