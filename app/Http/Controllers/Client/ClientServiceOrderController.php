<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Service;
use App\Models\ServiceOrder;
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
            // ASSUMPTION: documents arrive as an associative array keyed
            // by the requirement slug the wizard showed the client
            // (e.g. documents[means_of_id], documents[proof_of_address]).
            'documents' => ['nullable', 'array'],
            'documents.*' => ['nullable', 'file', 'max:10240'],
        ]);

        $service = Service::findOrFail($validated['service_id']);

        $serviceOrder = ServiceOrder::create([
            'client_id' => $client->id,
            'engagement_id' => $validated['engagement_id'] ?? null,
            'service_id' => $service->id,
            'notes' => $validated['notes'] ?? null,
            'status' => 'pending_payment',
            'amount' => $service->price,
            'paid' => false,
        ]);

        // ASSUMPTION: ServiceOrder has a polymorphic documents() relation
        // and Document has client_id/type/path/original_name/status
        // columns, mirroring the payments() relation already on this
        // model. Adjust field names to match the real Document model.
        foreach ($request->file('documents', []) as $key => $file) {
            if (! $file) {
                continue;
            }

            $path = $file->store("service-orders/{$serviceOrder->id}", 'local');

            $serviceOrder->documents()->create([
                'client_id' => $client->id,
                'type' => $key,
                'path' => $path,
                'original_name' => $file->getClientOriginalName(),
                'status' => 'pending',
            ]);
        }

        return redirect()->route('portal.services.show', $serviceOrder->id)
            ->with('status', 'Service order submitted.');
    }
}