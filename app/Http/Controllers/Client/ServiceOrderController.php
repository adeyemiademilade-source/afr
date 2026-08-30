<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Document;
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
            // FIXED — Engagement.status was dropped (see the service-order
            // unification for business registration). "Open" (still needs
            // attention, safe to attach a new a-la-carte order to) now
            // means "has at least one serviceOrder that isn't completed/
            // cancelled" — Engagement::scopeOpen() carries that query.
            'engagements' => $client->engagements()->open()->get(['id', 'reference']),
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
            // Dynamic intake answers from New.tsx's per-service questions
            // step — shape isn't validated key-by-key against the
            // service's intake_schema here, same "trust the JSON, degrade
            // gracefully" stance as the admin textarea. Stored as-is
            // under details.answers.
            'answers' => ['nullable', 'array'],
            'answers.*' => ['nullable', 'string'],
            // Documents collected in the same wizard step — required-slot
            // uploads carry `type` matching an entry from the service's
            // resolved intake_required_documents (its own override if one
            // is set, otherwise its ServiceType's — see
            // Service::getIntakeRequiredDocumentsAttribute()); client-added
            // extras (the "+" button) carry `type` = 'other' and a
            // free-text `description` instead, since they have no
            // predefined schema entry to identify them by. Entries with no
            // file attached are just skipped rather than rejected — an
            // unfilled optional slot isn't an error.
            'documents' => ['nullable', 'array'],
            'documents.*.type' => ['nullable', 'string', 'max:255'],
            'documents.*.description' => ['nullable', 'string', 'max:500'],
            'documents.*.file' => ['nullable', 'file', 'max:10240', 'mimes:pdf,jpg,jpeg,png'],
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
            'details' => ! empty($validated['answers']) ? ['answers' => $validated['answers']] : null,
        ]);

        foreach ($validated['documents'] ?? [] as $doc) {
            if (empty($doc['file'])) {
                continue;
            }

            $file = $doc['file'];
            $path = $file->store('documents/service-order/' . $serviceOrder->id, 'local');

            Document::create([
                'client_id' => $client->id,
                'documentable_type' => ServiceOrder::class,
                'documentable_id' => $serviceOrder->id,
                'type' => $doc['type'] ?? 'other',
                'description' => $doc['description'] ?? null,
                'file_path' => $path,
                'original_filename' => $file->getClientOriginalName(),
                'mime_type' => $file->getMimeType(),
                'size_bytes' => $file->getSize(),
                'status' => 'pending',
            ]);
        }

        return redirect()->route('portal.services.index')->with('status', 'Service order submitted.');
    }
}