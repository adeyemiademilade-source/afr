<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Concerns\InitializesPaystackPayment;
use App\Http\Controllers\Controller;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Services\PaystackService;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Client-facing a-la-carte service ordering: browse the live catalog,
 * order one directly (no package involved), track status, and pay.
 * Vendor assignment stays invisible here — only the client's own
 * advisor is shown, same policy as every other client module.
 */
class ServiceOrderController extends Controller
{
    use InitializesPaystackPayment;

    public function __construct(protected PaystackService $paystack) {}

    /**
     * Browse the service catalog — a separate page from "my orders".
     */
    public function browse(Request $request): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $services = Service::query()
            ->where('is_active', true)
            ->with('serviceType:id,name')
            ->when($request->string('search')->toString(), fn ($q, $search) =>
                $q->where('name', 'like', "%{$search}%")
            )
            ->orderBy('sort_order')
            ->orderBy('name')
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('client/services/Browse', [
            'services' => $services,
            'filters' => $request->only(['search']),
            'engagements' => $client->engagements()
                ->whereNotIn('status', ['completed', 'cancelled'])
                ->get(['id', 'reference']),
        ]);
    }

    /**
     * The client's own service order history.
     */
    public function index(Request $request): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $orders = ServiceOrder::query()
            ->where('client_id', $client->id)
            ->with(['service:id,name,price', 'advisor.user:id,name', 'engagement:id,reference'])
            ->latest()
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('client/services/Index', [
            'orders' => $orders,
        ]);
    }

    public function show(Request $request, ServiceOrder $serviceOrder): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');
        abort_unless($serviceOrder->client_id === $client->id, 403);

        $serviceOrder->load(['service', 'advisor.user:id,name', 'engagement:id,reference', 'payments']);

        return Inertia::render('client/services/Show', [
            'order' => $serviceOrder,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $validated = $request->validate([
            'service_id' => ['required', Rule::exists('services', 'id')->where('is_active', true)],
            'engagement_id' => ['nullable', Rule::exists('engagements', 'id')->where('client_id', $client->id)],
            'notes' => ['nullable', 'string'],
            'pay_now' => ['boolean'],
        ]);

        $service = Service::findOrFail($validated['service_id']);

        $order = ServiceOrder::create([
            'client_id' => $client->id,
            'engagement_id' => $validated['engagement_id'] ?? null,
            'service_id' => $service->id,
            'notes' => $validated['notes'] ?? null,
            'status' => 'pending_payment',
            'amount' => $service->price,
            'paid' => false,
        ]);

        // The public virtual-address CTA modal (and any other public
        // "buy this service now" flow) creates the order and pays for it
        // in a single request — it has no portal page to land on between
        // creating the order and initiating payment, so it flags pay_now
        // instead of relying on a second visit to
        // PaystackPaymentController::initialize().
        if ($request->boolean('pay_now')) {
            return $this->initializePaystackPayment($request, $order, 'service-order');
        }

        return redirect()->route('portal.services.index')->with('status', 'Service order submitted.');
    }
}