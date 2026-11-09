<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Concerns\InitializesPaystackPayment;
use App\Http\Controllers\Controller;
use App\Models\CacNameSearch;
use App\Models\Document;
use App\Models\Engagement;
use App\Models\QuoteInvoice;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Services\PaystackService;
use App\Support\ClientOrderPayload;
use App\Support\OrderComments;
use App\Support\OrderPaymentState;
use App\Support\SessionCart;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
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
     * Two different tables feed one paginated list, so the page itself is
     * cut in the database: a cheap UNION of just (kind, id, created_at)
     * from both tables is sorted and paginated, and only the ten rows on
     * the requested page are then loaded in full. The work per request
     * stays the same however long the client's order history grows — it
     * used to load every order, with every document and payment, into
     * memory just to show ten.
     */
    public function index(Request $request): Response
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        // Both models use SoftDeletes; a raw union has to repeat that scope.
        $keys = DB::query()
            ->fromSub(
                DB::table('engagements')
                    ->where('client_id', $client->id)
                    ->whereNull('deleted_at')
                    ->select([DB::raw("'engagement' as kind"), 'id', 'created_at'])
                    ->unionAll(
                        DB::table('service_orders')
                            ->where('client_id', $client->id)
                            ->whereNull('engagement_id')
                            ->whereNull('deleted_at')
                            ->select([DB::raw("'order' as kind"), 'id', 'created_at'])
                    ),
                'orders'
            )
            // id/kind break created_at ties so a page boundary never
            // repeats or skips a row between two requests.
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->orderBy('kind')
            ->paginate(10)
            ->withQueryString();

        $idsOf = fn (string $kind) => $keys->getCollection()->where('kind', $kind)->pluck('id')->all();

        // Only what the row needs. payments is trimmed to the columns
        // OrderPaymentState reads (its meta holds Paystack access codes and
        // is never needed here); documents are only counted.
        $payments = 'payments:id,payable_type,payable_id,status,provider';

        $engagements = Engagement::query()
            ->whereIn('id', $idsOf('engagement'))
            ->with([
                'package:id,name,service_type',
                'serviceOrders' => fn ($q) => $q->withCount('documents'),
                'serviceOrders.service:id,name',
                $payments,
            ])
            ->get()
            ->keyBy('id');

        $standalone = ServiceOrder::query()
            ->whereIn('id', $idsOf('order'))
            ->with(['service:id,name', $payments])
            ->withCount('documents')
            ->get()
            ->keyBy('id');

        $keys->setCollection(
            $keys->getCollection()
                ->map(fn ($row) => $row->kind === 'engagement'
                    ? ($engagements->has($row->id) ? $this->engagementRow($engagements[$row->id]) : null)
                    : ($standalone->has($row->id) ? $this->standaloneOrderRow($standalone[$row->id]) : null))
                // A row deleted between the two queries just drops out.
                ->filter()
                ->values()
        );

        return Inertia::render('client/orders/Index', [
            'orders' => $keys,
            // Invoices staff raised for this client's quote requests that
            // still await payment — so someone who lost the email can find
            // the link. Matched by client or by the account's email, the
            // same rule QuoteInvoice::canBePaidBy() applies when paying.
            'pending_invoices' => QuoteInvoice::query()
                ->where('status', QuoteInvoice::STATUS_SENT)
                ->where(fn ($q) => $q->where('client_id', $client->id)
                    ->orWhereRaw('lower(email) = ?', [mb_strtolower($request->user()->email)]))
                ->where(fn ($q) => $q->whereNull('expires_at')->orWhereDate('expires_at', '>=', today()))
                ->latest('id')
                ->get()
                ->map(fn (QuoteInvoice $invoice) => [
                    'reference' => $invoice->reference,
                    'total' => (float) $invoice->total,
                    'expires_at' => $invoice->expires_at?->toDateString(),
                    'url' => $invoice->url,
                ])
                ->values(),
        ]);
    }

    /** One My Orders row for a business-registration / cart Engagement. */
    protected function engagementRow(Engagement $engagement): array
    {
        return [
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
                ->map(fn (ServiceOrder $so) => $this->serviceSummary($so, (int) $so->documents_count))
                ->values(),
            'amount' => $engagement->amount,
            'paid' => $engagement->paid,
            'refunded' => $engagement->refunded,
            'status' => $engagement->status,
            'created_at' => $engagement->created_at,
            // Paid but the client never filled in the intake page (e.g. a
            // bank transfer confirmed later) — see Engagement::needsIntake().
            'intake_url' => $engagement->needsIntake() ? route('portal.cart.intake', $engagement) : null,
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
            'attention_reason' => $reason = \App\Support\ClientAttention::reasonFor($engagement),
            'needs_attention' => $reason !== null,
        ];
    }

    /** One My Orders row for a standalone (no-Engagement) ServiceOrder. */
    protected function standaloneOrderRow(ServiceOrder $order): array
    {
        return [
            'key' => 'order-' . $order->id,
            'type' => 'service_order',
            'reference' => $order->reference,
            'title' => $order->service?->name ?? $order->reference,
            'documents' => null,
            // A standalone order is a single service — listed the same
            // way so every row expands to the same shape.
            'services' => [$this->serviceSummary($order, (int) $order->documents_count)],
            'amount' => $order->amount,
            'paid' => $order->paid,
            'refunded' => (bool) $order->refunded,
            'status' => $order->status,
            'created_at' => $order->created_at,
            'show_route' => 'portal.services.show',
            'show_id' => $order->id,
            'payable_type' => 'service-order',
            'payable_id' => $order->id,
            'payment' => $this->paymentSummary($order),
            'attention_reason' => $reason = \App\Support\ClientAttention::reasonFor($order),
            'needs_attention' => $reason !== null,
        ];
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
            'refunded' => (bool) $order->refunded,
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
                'refunded' => (bool) $serviceOrder->refunded,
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

    /**
     * The CacNameSearch id to record on a new order, or null.
     *
     * Packages re-verify their name check server-side
     * (EngagementController::verifyNameSearch); this does the same for a
     * standalone registration service, but never rejects the order — a
     * missing, stale, mismatched or someone else's search just means the order
     * carries no verified check (so it won't reset the free-search count),
     * exactly as before. "I already have a name" orders send no id at all.
     *
     * Valid = succeeded + available, for this service's entity type, for the
     * same name as answers.proposed_name, run in the last 2 hours (the same
     * window packages use), by this user or an unclaimed guest (claimed here,
     * so it can't be spent twice).
     */
    protected function verifiedNameSearchId(Request $request, Service $service, array $validated): ?int
    {
        $entityType = $service->name_search_entity_type;
        $searchId = $validated['cac_name_search_id'] ?? null;
        $proposed = $validated['answers']['proposed_name'] ?? null;

        if ($entityType === null || ! $searchId || ! is_string($proposed) || trim($proposed) === '') {
            return null;
        }

        $search = CacNameSearch::query()
            ->where('id', $searchId)
            ->where(fn ($q) => $q->where('user_id', $request->user()->id)->orWhereNull('user_id'))
            ->where('entity_type', $entityType)
            ->where('succeeded', true)
            ->where('available', true)
            ->where('created_at', '>=', now()->subHours(2))
            ->first();

        if ($search === null || ! SessionCart::sameName($search->name, $proposed)) {
            return null;
        }

        if ($search->user_id === null) {
            $search->forceFill(['user_id' => $request->user()->id])->save();
        }

        return $search->id;
    }

    public function store(Request $request): RedirectResponse|HttpResponse
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $validated = $request->validate([
            'service_id' => ['required', Rule::exists('services', 'id')->where('is_active', true)],
            'engagement_id' => ['nullable', Rule::exists('engagements', 'id')->where('client_id', $client->id)],
            'notes' => ['nullable', 'string', 'max:5000'],
            // Dynamic intake answers from New.tsx's per-service questions
            // step — shape isn't validated key-by-key against the
            // service's intake_schema here, same "trust the JSON, degrade
            // gracefully" stance as the admin textarea. Stored as-is
            // under details.answers.
            'answers' => ['nullable', 'array'],
            'answers.*' => ['nullable', 'string', 'max:5000'],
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
            // The id of the name check the wizard just ran for a registration
            // service — see verifiedNameSearchId().
            'cac_name_search_id' => ['nullable', 'integer'],
        ]);

        $service = Service::findOrFail($validated['service_id']);

        // Recorded on the order only when it really is a fresh, available
        // check of the name being ordered. It's what makes a paid
        // registration count as "name searched AND paid for" for the free
        // search allowance (App\Support\NameSearchQuota).
        $nameSearchId = $this->verifiedNameSearchId($request, $service, $validated);

        $details = ! empty($validated['answers']) ? ['answers' => $validated['answers']] : [];
        if ($nameSearchId !== null) {
            // Same keys CartController::checkout() writes for a cart order.
            $details['cac_name_search_id'] = $nameSearchId;
            $details['name_confirmed'] = 'checked';
        }

        $serviceOrder = ServiceOrder::create([
            'client_id' => $client->id,
            'engagement_id' => $validated['engagement_id'] ?? null,
            'service_id' => $service->id,
            'notes' => $validated['notes'] ?? null,
            'status' => 'pending_payment',
            'amount' => $service->price,
            'paid' => false,
            'details' => $details !== [] ? $details : null,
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