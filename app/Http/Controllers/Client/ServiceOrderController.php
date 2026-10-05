<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Concerns\InitializesPaystackPayment;
use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\Engagement;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Services\PaystackService;
use App\Support\ClientOrderPayload;
use App\Support\OrderComments;
use App\Support\OrderPaymentState;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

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
     * Ordering from here goes through the cart (Add to cart -> checkout ->
     * payment -> intake), not the order wizard; see Browse.tsx.
     */
    public function browse(Request $request): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $services = Service::query()
            ->where('is_active', true)
            // 'slug' MUST be selected: Service::needs_domain_search /
            // name_search_entity_type (both appended to every serialized
            // Service) resolve from serviceType->slug, so without it every
            // card here read as "needs no name/domain check" and Browse
            // would let a service into the cart without the check it needs.
            ->with('serviceType:id,name,slug')
            ->orderBy('sort_order')
            ->orderBy('name')
            // The whole active catalog, not a page of it: the Browse page's
            // search box filters this list in the browser, so it has to
            // see every service to be able to find any of them.
            ->get();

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
     * The client's unified order history — every order type in one list.
     *
     * Business-registration packages create one ServiceOrder row per
     * bundled service under a shared Engagement (see
     * EngagementController::store()), so those are rolled up here into
     * one row per Engagement — using its own status/amount/paid/
     * documents_* accessors, which already aggregate across the
     * package's ServiceOrders (see Engagement::status() etc.) — rather
     * than showing every bundled ServiceOrder as its own line. Every
     * other order type (a-la-carte services, and virtual-address/
     * branding/digital-marketing, which are ServiceOrder rows too per
     * the service-order unification) has no Engagement and lists as its
     * own ServiceOrder row.
     *
     * Two different Eloquent models feeding one paginated list means
     * this can't be a single ->paginate() query — both collections are
     * fetched in full, merged, sorted, and sliced into a
     * LengthAwarePaginator by hand instead.
     */
    public function index(Request $request): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $registrationOrders = $client->engagements()
            ->with(['package:id,name,service_type', 'serviceOrders.service:id,name', 'serviceOrders.documents', 'payments'])
            ->get()
            ->map(fn ($engagement) => [
                'key' => 'engagement-' . $engagement->id,
                'type' => 'business_registration',
                'reference' => $engagement->reference,
                'title' => $engagement->package?->name ?? 'Business registration',
                // Engagements also carry branding and domain packages —
                // only the CAC-style ones are "Registration" orders. The
                // list tags the rest as plain packages.
                'is_registration' => ! in_array($engagement->package?->service_type, ['branding', 'domain_registration'], true),
                'documents' => "{$engagement->documents_uploaded} / {$engagement->documents_required}",
                // The services bundled in this order — what the row's
                // accordion lists when expanded.
                'services' => $engagement->serviceOrders
                    ->map(fn (ServiceOrder $so) => $this->serviceSummary($so, $so->documents->count()))
                    ->values(),
                'amount' => $engagement->amount,
                'paid' => $engagement->paid,
                'status' => $engagement->status,
                'created_at' => $engagement->created_at,
                // Service-only cart orders (no package) have no package
                // page — link straight to their first service order.
                'show_route' => $engagement->package_id === null && $engagement->serviceOrders->isNotEmpty()
                    ? 'portal.services.show'
                    : 'portal.business-registration.show',
                'show_id' => $engagement->package_id === null && $engagement->serviceOrders->isNotEmpty()
                    ? $engagement->serviceOrders->sortBy('id')->first()->id
                    : $engagement->id,
                // What the row's Payment cell should offer — see
                // OrderPaymentState. payable_type is the
                // Payment::PAYABLE_TYPES alias the pay endpoints expect.
                'payable_type' => 'engagement',
                'payable_id' => $engagement->id,
                'payment' => $this->paymentSummary($engagement),
            ]);

        $serviceOrders = ServiceOrder::where('client_id', $client->id)
            ->whereNull('engagement_id')
            ->with(['service:id,name', 'payments'])
            ->withCount('documents')
            ->get()
            ->map(fn (ServiceOrder $order) => [
                'key' => 'order-' . $order->id,
                'type' => 'service_order',
                'reference' => $order->reference,
                'title' => $order->service?->name ?? $order->reference,
                'documents' => null,
                // A standalone order is a single service — listed the same
                // way so every row expands to the same shape.
                'services' => [$this->serviceSummary($order, $order->documents_count)],
                'amount' => $order->amount,
                'paid' => $order->paid,
                'status' => $order->status,
                'created_at' => $order->created_at,
                'show_route' => 'portal.services.show',
                'show_id' => $order->id,
                'payable_type' => 'service-order',
                'payable_id' => $order->id,
                'payment' => $this->paymentSummary($order),
            ]);

        $all = $registrationOrders->concat($serviceOrders)->sortByDesc('created_at')->values();

        $perPage = 10;
        $page = LengthAwarePaginator::resolveCurrentPage();

        $orders = new LengthAwarePaginator(
            $all->forPage($page, $perPage)->values(),
            $all->count(),
            $perPage,
            $page,
            ['path' => $request->url(), 'query' => $request->query()]
        );

        return Inertia::render('client/orders/Index', [
            'orders' => $orders,
        ]);
    }

    /**
     * One service line in a My Orders row's accordion. Not the order's
     * full detail — that's its own page — just what answers "where is
     * this one at": stage, payment and documents on file.
     *
     * @return array<string, mixed>
     */
    protected function serviceSummary(ServiceOrder $order, int $documentsUploaded): array
    {
        return [
            'id' => $order->id,
            'name' => $order->service?->name ?? $order->reference,
            'status' => $order->status,
            'sub_status' => $order->details['sub_status'] ?? null,
            'amount' => $order->amount,
            'paid' => (bool) $order->paid,
            'documents_uploaded' => $documentsUploaded,
        ];
    }

    public function show(Request $request, ServiceOrder $serviceOrder): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');
        abort_unless($serviceOrder->client_id === $client->id, 403);

        $serviceOrder->load([
            'service.serviceType',
            'advisor.user:id,name',
            'engagement:id,reference',
            'payments',
            // Both client uploads and anything an admin/advisor uploaded
            // for this order — ClientOrderPayload::document() tells them
            // apart via Document::source(). Vendor files are a separate
            // model (JobAssignmentFile) and never appear here.
            'documents.uploader.user:id,name',
        ]);

        $service = $serviceOrder->service;
        $documentLabels = OrderComments::documentLabels($serviceOrder);
        $editable = $serviceOrder->isClientEditable();

        // A service bundled into a package order has no answers of its
        // own: the package's intake answers (and the order notes) live on
        // the Engagement and were given for the whole order. Show those
        // here, and keep their comment threads on the Engagement so a
        // thread reads the same from this page and the package page. A
        // cart-checkout engagement (no package) is the opposite — each
        // service collected its own intake — so it keeps its own.
        $packageOrder = $this->packageOrderFor($serviceOrder);
        $answerSource = $packageOrder ?? $serviceOrder;

        // Explicit arrays, not the models: the models would send
        // documents.file_path and payments.meta (Paystack access codes)
        // to the browser.
        return Inertia::render('client/services/Show', [
            'order' => [
                'id' => $serviceOrder->id,
                'reference' => $serviceOrder->reference,
                'status' => $serviceOrder->status,
                'sub_status' => $serviceOrder->sub_status,
                'amount' => $serviceOrder->amount,
                'paid' => $serviceOrder->paid,
                'notes' => $serviceOrder->notes,
                'created_at' => $serviceOrder->created_at,
                'service' => $service ? ['id' => $service->id, 'name' => $service->name] : null,
                'engagement' => $serviceOrder->engagement
                    ? ['id' => $serviceOrder->engagement->id, 'reference' => $serviceOrder->engagement->reference]
                    : null,
                'advisor' => $serviceOrder->advisor?->user?->name,
            ],
            // The client's answers plus their own order notes, each row
            // carrying what the inline edit form needs (type/options/
            // editable) — see OrderComments::intakeRows().
            'intake' => OrderComments::intakeRows($answerSource),
            'can_edit' => $editable,
            'can_edit_answers' => $answerSource->isClientEditable(),
            // Who the "Your responses" card (and every comment thread on
            // this page) belongs to: the package order, or this order.
            'comment_thread' => [
                'scope' => $packageOrder ? 'engagement' : 'service-order',
                'order_id' => $answerSource->id,
            ],
            'answers_order' => $packageOrder
                ? ['id' => $packageOrder->id, 'reference' => $packageOrder->reference]
                : null,
            // The document slots the "add a document" form offers.
            'required_documents' => collect($service?->intake_required_documents ?? [])
                ->map(fn ($slot) => ['type' => $slot['type'], 'label' => $slot['label'] ?? $slot['type']])
                ->values(),
            // Documents the advisor has asked this client for on this order.
            'document_requests' => $serviceOrder->documentRequests()->open()->latest()->get()
                ->map(fn ($r) => ClientOrderPayload::documentRequest($r))
                ->values(),
            // "answer:{key}" / "document:{id}" => comment thread.
            'comments' => OrderComments::groupedForClient($answerSource, $request->user()->id),
            'payment' => OrderPaymentState::for($serviceOrder),
            'payments' => $serviceOrder->payments->sortByDesc('id')->values()
                ->map(fn ($payment) => ClientOrderPayload::payment($payment)),
            'documents' => $serviceOrder->documents->sortByDesc('created_at')->values()
                ->map(fn ($document) => ClientOrderPayload::document($document, $documentLabels, null, $editable)),
        ]);
    }

    /**
     * The package order (Engagement) whose answers this service shares,
     * fully loaded for OrderComments (package, documents, filings), or
     * null when the service has its own answers — standalone, or part of
     * a cart checkout (package_id null).
     */
    protected function packageOrderFor(ServiceOrder $serviceOrder): ?Engagement
    {
        if (! $serviceOrder->engagement_id) {
            return null;
        }

        $engagement = Engagement::with([
            'package',
            'documents',
            'serviceOrders.service',
            'serviceOrders.documents',
        ])->find($serviceOrder->engagement_id);

        return $engagement?->package_id !== null ? $engagement : null;
    }

    /**
     * Lets the client re-edit what they told us when ordering: their
     * answers to the service's intake questions, and their order notes
     * (posted under OrderComments::NOTES_KEY, stored in `notes`).
     *
     * Only keys that are still in the service's question schema and not
     * locked (OrderComments::LOCKED_ANSWER_KEYS) are applied; anything
     * else in the payload is ignored rather than trusted. Answers that
     * aren't posted are left exactly as they were.
     */
    public function updateAnswers(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');
        abort_unless($serviceOrder->client_id === $client->id, 403);
        abort_unless($serviceOrder->isClientEditable(), 422, 'This order is closed and can no longer be edited.');
        // The answers on a bundled service are the package order's —
        // edited there (EngagementController::updateAnswers()), never
        // written onto the service order where nothing reads them.
        abort_if($this->packageOrderFor($serviceOrder) !== null, 422, 'Edit these responses from the package order page.');

        $validated = $request->validate([
            'answers' => ['required', 'array'],
            'answers.*' => ['nullable', 'string', 'max:5000'],
        ]);

        $incoming = OrderComments::editableAnswers($serviceOrder, $validated['answers']);

        $changes = [];

        if ($incoming !== []) {
            $details = $serviceOrder->details ?? [];
            $details['answers'] = array_merge($details['answers'] ?? [], $incoming);
            $changes['details'] = $details;
        }

        if (array_key_exists(OrderComments::NOTES_KEY, $validated['answers'])) {
            $changes['notes'] = $validated['answers'][OrderComments::NOTES_KEY];
        }

        if ($changes !== []) {
            $serviceOrder->update($changes);
        }

        return back()->with('status', 'Your responses were updated.');
    }

    /**
     * The slice of OrderPaymentState the My Orders list needs to draw a
     * Payment cell (the bank details are only needed on the view pages).
     */
    protected function paymentSummary($payable): array
    {
        return \Illuminate\Support\Arr::only(
            OrderPaymentState::for($payable),
            ['state', 'can_pay', 'last_failed'],
        );
    }

    public function store(Request $request): RedirectResponse|HttpResponse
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
            // Set by order-wizard.tsx's submit() — see
            // InitializesPaystackPayment's doc comment / the identical
            // field on EngagementController::store().
            'pay_now' => ['boolean'],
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

        // Tracks whether the domain-registration hosting upsell below
        // creates a second, separate ServiceOrder. pay_now only ever
        // pays for ONE payable (Payment is a single polymorphic row —
        // see Payment::PAYABLE_TYPES), so a second order here means
        // there's no single "the" order left to send to checkout; the
        // client pays each one from "My Orders" instead, same as any
        // other multi-item cart would need its own bundling support we
        // don't have yet.
        $createdCompanionOrder = false;

        // Domain Name Registration's one intake question (see
        // ServiceIntakeSchemaOverridesSeeder) is a hosting upsell asked
        // once a domain's been found — answering with one of the three
        // tiers creates a second, companion ServiceOrder for that hosting
        // plan, same centralized ServiceOrder-only pattern
        // Admin\HostingServiceController reads (details.domain/server/
        // renews_at/sub_status), not a separate table. "No, just the
        // domain" (or the question not being answered at all) creates
        // nothing extra, same as any other declined upsell.
        if ($service->slug === 'domain-name-registration') {
            $hostingChoice = $validated['answers']['hosting_package'] ?? null;

            if ($hostingChoice && $hostingChoice !== 'No, just the domain') {
                $hostingService = Service::where('name', $hostingChoice)->where('is_active', true)->first();

                if ($hostingService) {
                    $createdCompanionOrder = true;

                    ServiceOrder::create([
                        'client_id' => $client->id,
                        'engagement_id' => $validated['engagement_id'] ?? null,
                        'service_id' => $hostingService->id,
                        'status' => 'pending_payment',
                        'amount' => $hostingService->price,
                        'paid' => false,
                        'details' => [
                            // Same key ServiceOrderController::store()'s
                            // 'proposed_domain' answer uses for the
                            // domain itself (see order-wizard.tsx's
                            // finalAnswers) — carried over so the hosting
                            // order isn't left with no domain to point at.
                            'domain' => $validated['answers']['proposed_domain'] ?? null,
                        ],
                    ]);
                }
            }
        }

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

        if ($request->boolean('pay_now') && ! $createdCompanionOrder) {
            return $this->initializePaystackPayment($request, $serviceOrder, 'service-order');
        }

        return redirect()->route('portal.services.index')->with('status', 'Service order submitted.');
    }
}