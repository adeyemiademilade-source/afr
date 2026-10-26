<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Concerns\InitializesPaystackPayment;
use App\Http\Controllers\Controller;
use App\Models\CacNameSearch;
use App\Models\Client;
use App\Models\DomainNameSearch;
use App\Models\DomainTldPrice;
use App\Models\Document;
use App\Models\Engagement;
use App\Models\Package;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Support\AddonSuggestions;
use App\Support\IntakeDedupe;
use App\Support\SessionCart;
use App\Services\PaystackService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

/**
 * Checkout for the public cart (App\Support\SessionCart — a
 * session-backed cart of service ids plus at most one package id,
 * added to from any service's or package's "Add to cart" button; see
 * /cart, cart.tsx).
 *
 * Turns that cart into one Engagement bundling one ServiceOrder per
 * cart item (service or package-bundled service alike), then pays for
 * all of them in a single Paystack transaction — the same "one
 * container, several ServiceOrders, one payment" shape
 * Client\EngagementController::store() already uses for
 * business-registration packages bought through the "Get started"
 * wizard. No new cart/payment schema needed for this — see
 * service-detail-pages-handover.md §2 "Option B": Engagement already IS
 * that container, just previously only ever created from a single
 * package.
 *
 * NAME / DOMAIN CHECKS COME BEFORE PAYMENT — anything in the cart that
 * needs a CAC business-name check or a domain-availability check carries
 * that check into the cart (App\Support\SessionCart; the cart endpoints
 * refuse the item without it). checkout() re-verifies every carried check
 * server-side — a missing, mismatched or expired (older than
 * CHECK_MAX_AGE_HOURS) check sends the client back to the cart to run it
 * again instead of taking money — and stores the confirmed name/domain on
 * the Engagement (package carts, and single-name service carts) and on
 * each ServiceOrder's details. Payment, then intake(), which therefore
 * only ever shows the name/domain as already confirmed; it never asks for
 * them again. "I already have one" (own) is accepted where allowed and is
 * recorded without a search id — an advisor confirms it manually.
 *
 * PACKAGE VIA CART vs PACKAGE VIA WIZARD — a package bought this way gets
 * the exact same Engagement + one-ServiceOrder-per-bundled-service shape
 * EngagementController::store() builds, and package_id is set here too
 * (cart.js only ever allows one package in the cart at a time — see its
 * doc comment — so there's no ambiguity about which package an Engagement
 * belongs to).
 */
class CartController extends Controller
{
    use InitializesPaystackPayment;

    /** How long a carried name/domain availability check stays trusted at checkout. */
    protected const CHECK_MAX_AGE_HOURS = 24;

    /**
     * An unpaid cart order nobody ever tried to pay is cancelled by the next
     * checkout once it is this old — see retireStaleCartEngagements().
     * The grace period keeps a checkout still in flight in another tab safe.
     */
    protected const STALE_CART_MINUTES = 10;

    public function __construct(protected PaystackService $paystack) {}

    public function checkout(Request $request): RedirectResponse|HttpResponse
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        // The order is built from the SESSION cart (App\Support\
        // SessionCart), not from ids the browser posts, so the client can't
        // add or reprice anything at checkout. At most one package per
        // cart; see cart.js's doc comment on why the schema (one nullable
        // package_id per Engagement) doesn't support more than one.
        $services = Service::with('serviceType:id,name,slug,intake_schema')
            ->whereIn('id', SessionCart::serviceIds())
            ->where('is_active', true)
            ->get();

        $package = null;
        if (SessionCart::packageId()) {
            $package = Package::with('services')
                ->where('is_active', true)
                ->find(SessionCart::packageId());
        }

        if ($package) {
            abort_if(
                $package->services->isEmpty(),
                422,
                'This package has no services configured — contact support.'
            );
        }

        abort_if($services->isEmpty() && ! $package, 422, 'Your cart is empty.');

        // Quote-only services (Service::hasFixedPrice() === false, price
        // === null) have no figure to charge up front. Because the cart is
        // read from the session (which can hold a quote-only service —
        // cart.tsx tells the visitor it "won't be included in checkout"),
        // those are skipped here rather than rejected, and stay in the cart
        // afterwards. Only a cart with nothing payable left is refused.
        //
        // The standalone domain service (Service::DOMAIN_ONLY_SLUG) has no
        // catalog price (it depends on the extension) — it IS payable once
        // its domain is confirmed, priced from that domain's re-verified
        // availability check (or its extension's configured price).
        //
        // Every item that needs a name/domain check has it re-verified
        // here. $checks[service id] = ['domain' => ?array, 'name' => ?array];
        // anything unsatisfied is collected in $problems and stops
        // checkout before any order or payment exists.
        $checks = [];
        $problems = [];

        $services = $services->filter(function (Service $s) use ($request, &$checks, &$problems) {
            $isDomainOnly = $s->slug === Service::DOMAIN_ONLY_SLUG;

            if (! $isDomainOnly && ! $s->hasFixedPrice()) {
                return false;
            }

            $requirements = SessionCart::requirementsForService($s);
            $domain = null;
            $name = null;

            if ($requirements['domain']) {
                $domain = $this->resolveDomainCheck($request, SessionCart::serviceDomain($s->id), $requirements['own_allowed']);

                if ($domain === null) {
                    $problems[] = "{$s->name} — domain name check";
                }
            }

            if ($requirements['name'] !== null) {
                $name = $this->resolveNameCheck($request, SessionCart::serviceName($s->id), $requirements['name'], $requirements['own_allowed']);

                if ($name === null) {
                    $problems[] = "{$s->name} — business name check";
                }
            }

            // Domain-only with a domain whose price is unknown stays quote-only.
            if ($isDomainOnly && $domain !== null && $domain['price'] === null) {
                return false;
            }

            $checks[$s->id] = ['domain' => $domain, 'name' => $name];

            return true;
        })->values();

        $packageDomain = null;
        $packageName = null;

        if ($package) {
            $requirements = SessionCart::requirementsForPackage($package);

            if ($requirements['domain']) {
                $packageDomain = $this->resolveDomainCheck($request, SessionCart::domain(), $requirements['own_allowed']);

                if ($packageDomain === null) {
                    $problems[] = "{$package->name} — domain name check";
                }
            }

            if ($requirements['name'] !== null) {
                $packageName = $this->resolveNameCheck($request, SessionCart::packageName(), $requirements['name'], $requirements['own_allowed']);

                if ($packageName === null) {
                    $problems[] = "{$package->name} — business name check";
                }
            } elseif (SessionCart::packageName() !== null) {
                // No name check of its own, but a name was carried in (see
                // CartSessionController::setPackage()). Keep it when it still
                // verifies; never block payment over it.
                $packageName = $this->resolveNameCheck($request, SessionCart::packageName(), null, false);
            }
        }

        if ($problems !== []) {
            return back()->withErrors([
                'payment' => 'Before you can pay, please run (or re-run) the availability check for: '
                    . implode('; ', array_unique($problems))
                    . '. A check expires after ' . self::CHECK_MAX_AGE_HOURS . ' hours.',
            ]);
        }

        abort_if($services->isEmpty() && ! $package, 422, 'Nothing in your cart can be checked out yet — quote-only items need a quote request.');

        // A service-only cart has no package to hold the name/domain, so the
        // Engagement takes it when every service agrees on one value — the
        // intake page then treats it as a single confirmed headline answer.
        $engagementName = $packageName ?? $this->soleCheck($checks, 'name');
        $engagementDomain = $packageDomain ?? $this->soleCheck($checks, 'domain');

        $engagement = DB::transaction(function () use ($client, $services, $package, $checks, $engagementName, $engagementDomain) {
            // Serialise this client's checkouts: a double-click or a second
            // tab waits here for the first to commit, so it finds that
            // order below instead of creating its own.
            Client::query()->whereKey($client->id)->lockForUpdate()->first();

            // What this cart becomes: one line per ServiceOrder. Package
            // lines use the same pricing math (price_override/quantity
            // pivot, falling back to the service's own price) as
            // EngagementController::store() and Package::
            // computed_services_total.
            $lines = [];

            if ($package) {
                foreach ($package->services as $service) {
                    $lines[] = [
                        'service_id' => $service->id,
                        'amount' => $service->packageLineAmount(),
                        'details' => ['documents_required' => 0],
                    ];
                }
            }

            foreach ($services as $service) {
                $domain = $checks[$service->id]['domain'] ?? null;
                $name = $checks[$service->id]['name'] ?? null;

                $answers = [];
                $details = [];

                if ($domain !== null) {
                    // Same keys the order wizard and hosting orders use
                    // (answers.proposed_domain / details.domain), so admin
                    // views and the advisor see the confirmed domain the
                    // way they always have.
                    $answers['proposed_domain'] = $domain['name'];
                    $details['domain'] = $domain['name'];
                    $details['domain_name_search_id'] = $domain['search_id'];
                    $details['domain_confirmed'] = $domain['own'] ? 'own' : 'checked';
                }

                if ($name !== null) {
                    $answers['proposed_name'] = $name['name'];
                    $details['cac_name_search_id'] = $name['search_id'];
                    $details['name_confirmed'] = $name['own'] ? 'own' : 'checked';
                }

                // Domain-only order: no hosting upsell (it can be bought as
                // an add-on after payment).
                if ($service->slug === Service::DOMAIN_ONLY_SLUG) {
                    $answers['hosting_package'] = 'No, just the domain';
                }

                if ($answers !== []) {
                    $details['answers'] = $answers;
                }

                $lines[] = [
                    'service_id' => $service->id,
                    'amount' => ($domain['price'] ?? null) !== null && $service->slug === Service::DOMAIN_ONLY_SLUG
                        ? $domain['price']
                        : $service->price,
                    'details' => $details !== [] ? $details : null,
                ];
            }

            // Each click used to create a brand-new Engagement, so an
            // abandoned or double-clicked checkout left a pile of unpaid
            // orders in My Orders. If this exact cart already has an
            // unpaid, untouched order, carry on with that one (the payment
            // step settles any earlier card attempt on it); and clear out
            // older unpaid orders nobody ever tried to pay.
            $existing = $this->reusableCartEngagement($client, $package, $engagementName, $engagementDomain, $lines);

            $this->retireStaleCartEngagements($client, $existing);

            if ($existing) {
                return $existing;
            }

            $engagement = Engagement::create([
                'client_id' => $client->id,
                'package_id' => $package?->id,
                'source' => 'cart',
                'sla_status' => 'on_track',
                'proposed_name' => $engagementName['name'] ?? null,
                'cac_name_search_id' => $engagementName['search_id'] ?? null,
                'proposed_domain' => $engagementDomain['name'] ?? null,
                'domain_name_search_id' => $engagementDomain['search_id'] ?? null,
            ]);

            foreach ($lines as $line) {
                ServiceOrder::create([
                    'client_id' => $client->id,
                    'engagement_id' => $engagement->id,
                    'service_id' => $line['service_id'],
                    'status' => 'pending_payment',
                    'amount' => $line['amount'],
                    'paid' => false,
                    'details' => $line['details'],
                ]);
            }

            return $engagement;
        });

        $engagement->load('serviceOrders');

        return $this->initializePaystackPayment($request, $engagement, 'engagement');
    }

    /**
     * The one name/domain every checked service in a service-only cart
     * agrees on, or null when there are none or they differ.
     *
     * @param  array<int, array{domain: ?array, name: ?array}>  $checks
     * @return array{name: string, search_id: int|null, own: bool}|null
     */
    protected function soleCheck(array $checks, string $kind): ?array
    {
        $found = collect($checks)->pluck($kind)->filter()->values();

        if ($found->isEmpty()) {
            return null;
        }

        $first = $found->first();
        $same = $found->every(fn (array $c) => mb_strtolower(trim($c['name'])) === mb_strtolower(trim($first['name'])));

        return $same ? $first : null;
    }

    /**
     * A carried domain, re-checked here rather than trusted: either the
     * client said they already own it (only where $allowOwn), or the
     * search must still be a successful "available" result for that exact
     * domain, recent enough, and belong to this user or be an unclaimed
     * guest search (which gets claimed). Anything else returns null — the
     * caller sends the client back to the cart to run the check again.
     *
     * @return array{name: string, search_id: int|null, price: float|null, own: bool}|null
     */
    protected function resolveDomainCheck(Request $request, ?array $carried, bool $allowOwn): ?array
    {
        if ($carried === null) {
            return null;
        }

        if (($carried['own'] ?? false) && $allowOwn) {
            return ['name' => $carried['name'], 'search_id' => null, 'price' => null, 'own' => true];
        }

        if (empty($carried['search_id'])) {
            return null;
        }

        $search = DomainNameSearch::query()
            ->where('id', $carried['search_id'])
            ->where('domain', $carried['name'])
            ->where('succeeded', true)
            ->where('available', true)
            ->where('created_at', '>=', now()->subHours(self::CHECK_MAX_AGE_HOURS))
            ->where(fn ($q) => $q->where('user_id', $request->user()->id)->orWhereNull('user_id'))
            ->first();

        if ($search === null) {
            return null;
        }

        if ($search->user_id === null) {
            $search->forceFill(['user_id' => $request->user()->id])->save();
        }

        return [
            'name' => $search->domain,
            'search_id' => $search->id,
            'price' => $search->price !== null ? (float) $search->price : DomainTldPrice::priceFor($search->domain),
            'own' => false,
        ];
    }

    /**
     * Business-name twin of resolveDomainCheck(): the CAC search must
     * still be a successful "available" result for that exact name and
     * entity type (or the client already has the name, where allowed).
     *
     * @return array{name: string, search_id: int|null, own: bool}|null
     */
    protected function resolveNameCheck(Request $request, ?array $carried, ?string $entityType, bool $allowOwn): ?array
    {
        if ($carried === null) {
            return null;
        }

        if (($carried['own'] ?? false) && $allowOwn) {
            return ['name' => $carried['name'], 'search_id' => null, 'own' => true];
        }

        if (empty($carried['search_id'])) {
            return null;
        }

        $search = CacNameSearch::query()
            ->where('id', $carried['search_id'])
            ->whereIn('entity_type', SessionCart::cacEntityTypes())
            ->where('succeeded', true)
            ->where('available', true)
            ->where('created_at', '>=', now()->subHours(self::CHECK_MAX_AGE_HOURS))
            ->where(fn ($q) => $q->where('user_id', $request->user()->id)->orWhereNull('user_id'))
            ->first();

        if ($search === null || ! SessionCart::sameName($search->name, $carried['name'])) {
            return null;
        }

        if ($search->user_id === null) {
            $search->forceFill(['user_id' => $request->user()->id])->save();
        }

        return ['name' => $search->name, 'search_id' => $search->id, 'own' => false];
    }

    /**
     * The "last step" — shown once payment succeeds (see
     * PaystackPaymentController::returnRoute(), which sends a
     * cart-checkout Engagement here instead of the business-registration
     * show page). Collects the same per-service intake info the normal
     * OrderWizard would have collected before payment (Service::
     * intake_questions / intake_required_documents — identical schema,
     * same 'details.answers' storage shape ServiceOrderController::
     * store() already uses) — just moved to AFTER payment for cart
     * checkout specifically, since asking for every item's intake
     * up front doesn't fit a multi-item cart.
     *
     * The business name / domain are NOT asked here any more: they were
     * checked and confirmed before payment (see the class doc comment and
     * checkout()), so this page only shows them as confirmed. The text
     * inputs remain only as a fallback for a legacy cart Engagement that
     * has none stored.
     *
     * Payment::markSuccessful() already flipped every one of this
     * engagement's serviceOrders to paid=true/status=in_progress by the
     * time this loads — this step only ever collects information, it
     * never re-touches payment state.
     */
    public function intake(Request $request, Engagement $engagement): InertiaResponse|RedirectResponse
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');
        abort_unless($engagement->client_id === $client->id, 403);

        if ($blocked = $this->intakeBlocked($request, $engagement)) {
            return $blocked;
        }

        $engagement->load(['package', 'documents', 'serviceOrders.service.serviceType:id,name,intake_schema', 'serviceOrders.documents']);

        // Each question is asked once: copies of a question that already
        // appears above (headline name/domain, the package, an earlier
        // service) are dropped from the page here, and storeIntake()
        // copies the one answer into them — see IntakeDedupe.
        $plan = $this->intakePlan($engagement);

        // Extras can only be bought once the order itself is paid (an
        // add-on payment is a separate, further charge — see
        // startAddonCheckout()).
        $canBuyAddons = $this->canBuyAddons($engagement);

        return Inertia::render('client/cart/Intake', [
            'engagement' => [
                'id' => $engagement->id,
                'reference' => $engagement->reference,
            ],
            'package' => $engagement->package ? [
                'name' => $engagement->package->name,
                'needs_name' => $engagement->package->name_search_entity_type !== null || filled($engagement->proposed_name),
                'needs_domain' => $engagement->package->needs_domain_search,
                'proposed_name' => $engagement->proposed_name,
                'proposed_domain' => $engagement->proposed_domain,
                // True when the domain was already availability-checked
                // before payment (package page hand-off) — intake shows
                // it as confirmed instead of asking the client to re-check.
                'domain_verified' => $engagement->domain_name_search_id !== null,
                // Same for the business name: confirmed by a CAC availability
                // check before payment (cart checkout re-verifies it). When
                // proposed_name is set but this is false, the client said
                // they already have the name and an advisor confirms it.
                'name_verified' => $engagement->cac_name_search_id !== null,
                // The package's own questions/documents — the same ones
                // the wizard's "package-questions" step collects (always
                // resolved from its mapped ServiceType, see Package::
                // getIntakeQuestionsAttribute()). Answers land on
                // Engagement.answers and uploads on the Engagement itself
                // (case-level), exactly like EngagementController::store().
                'intake_questions' => $plan['package'],
                'intake_required_documents' => $engagement->package->intake_required_documents,
                'answers' => $engagement->answers ?? [],
                'documents' => $engagement->documents->map(fn (Document $d) => [
                    'type' => $d->type,
                    'original_filename' => $d->original_filename,
                ])->values(),
            ] : null,
            'orders' => $engagement->serviceOrders->map(fn (ServiceOrder $order) => [
                'id' => $order->id,
                'service_name' => $order->service?->name,
                // What was confirmed before payment for THIS service (see
                // checkout()): shown as settled, never asked again.
                'search' => [
                    'name' => $order->details['answers']['proposed_name'] ?? null,
                    'name_verified' => ! empty($order->details['cac_name_search_id']),
                    'domain' => $order->details['domain'] ?? null,
                    'domain_verified' => ! empty($order->details['domain_name_search_id']),
                ],
                'intake_questions' => $plan['visible'][$order->id] ?? [],
                // How many of this service's questions were skipped because
                // the client already answers them elsewhere on the page.
                'hidden_count' => count($plan['mirrors'][$order->id] ?? []),
                'intake_required_documents' => $order->service?->intake_required_documents ?? [],
                'answers' => $order->details['answers'] ?? [],
                'documents' => $order->documents->map(fn (Document $d) => [
                    'type' => $d->type,
                    'original_filename' => $d->original_filename,
                ]),
            ])->values(),
            'addons' => $canBuyAddons ? AddonSuggestions::for($engagement) : [],
        ]);
    }

    public function storeIntake(Request $request, Engagement $engagement): RedirectResponse|HttpResponse
    {
        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');
        abort_unless($engagement->client_id === $client->id, 403);

        if ($blocked = $this->intakeBlocked($request, $engagement)) {
            return $blocked;
        }

        // Same loose "trust the JSON, degrade gracefully" validation
        // ServiceOrderController::store() already uses for `answers` —
        // not checked key-by-key against each service's intake_schema
        // here either.
        $validated = $request->validate([
            'orders' => ['required', 'array', 'min:1', 'max:50'],
            'orders.*.service_order_id' => [
                'required',
                Rule::exists('service_orders', 'id')->where('engagement_id', $engagement->id),
            ],
            'orders.*.answers' => ['nullable', 'array', 'max:100'],
            'orders.*.answers.*' => ['nullable', 'string', 'max:5000'],
            'orders.*.documents' => ['nullable', 'array', 'max:20'],
            'orders.*.documents.*.type' => ['nullable', 'string', 'max:255'],
            'orders.*.documents.*.description' => ['nullable', 'string', 'max:500'],
            'orders.*.documents.*.file' => ['nullable', 'file', 'max:10240', 'mimes:pdf,jpg,jpeg,png'],
            // Fallback only — checkout() already stored the confirmed
            // name/domain and storeIntake() refuses to overwrite it.
            'proposed_name' => ['nullable', 'string', 'max:255'],
            'proposed_domain' => ['nullable', 'string', 'max:255'],
            // Package-level intake (see intake()'s 'package' prop) — same
            // shape/contract as EngagementController::store()'s `answers`
            // and `documents`. Only honoured for a package Engagement.
            'answers' => ['nullable', 'array', 'max:100'],
            'answers.*' => ['nullable', 'string', 'max:5000'],
            'documents' => ['nullable', 'array', 'max:20'],
            'documents.*.type' => ['nullable', 'string', 'max:255'],
            'documents.*.description' => ['nullable', 'string', 'max:500'],
            'documents.*.file' => ['nullable', 'file', 'max:10240', 'mimes:pdf,jpg,jpeg,png'],
            // Add-on services ticked on the page. When present, this
            // request saves the intake exactly as usual and then sends the
            // client to pay for just those — see startAddonCheckout().
            'addon_service_ids' => ['nullable', 'array'],
            'addon_service_ids.*' => ['integer'],
        ]);

        // One submit at a time per order: the row lock makes a double-click
        // or a retried request wait for the first save to commit, so its
        // duplicate check (see attachIntakeDocument()) sees what was saved,
        // and a failure part-way rolls the whole save back.
        DB::transaction(function () use ($engagement, $client, $validated) {
            Engagement::query()->whereKey($engagement->id)->lockForUpdate()->first();

            $this->saveIntake($engagement, $client, $validated);
        });

        if (! empty($validated['addon_service_ids'])) {
            return $this->startAddonCheckout($request, $engagement, $validated['addon_service_ids']);
        }

        return redirect()->route('portal.services.index')
            ->with('status', "Thanks — we've got everything we need to get started.");
    }

    /**
     * Sell extra services on top of an already-paid cart order.
     *
     * The add-ons become ServiceOrders under THIS Engagement (so they're
     * processed together with the rest of the order, by the same advisor,
     * and show up on the same order page) — but only once the payment
     * succeeds: nothing is created here, the picked service ids and their
     * prices are recorded on a pending Payment and Payment::
     * markSuccessful() creates the orders (see applyAddons()). An abandoned
     * checkout therefore leaves the Engagement exactly as it was.
     *
     * Everything is re-derived server-side: the ids must be in
     * AddonSuggestions::eligible() (active, priced, not already in the
     * order), and the amount is summed here from the database, never from
     * anything the browser sent.
     *
     * @param  list<int>  $serviceIds
     */
    protected function startAddonCheckout(Request $request, Engagement $engagement, array $serviceIds): RedirectResponse|HttpResponse
    {
        $engagement->load('serviceOrders');

        if (! $this->canBuyAddons($engagement)) {
            return back()->withErrors(['payment' => 'Extras can only be added once your order is paid.']);
        }

        $eligible = AddonSuggestions::eligible($engagement);
        $serviceIds = array_values(array_unique(array_map('intval', $serviceIds)));
        $chosen = $eligible->only($serviceIds);

        if ($chosen->count() !== count($serviceIds)) {
            return back()->withErrors(['payment' => 'One of the extras you picked is no longer available — please refresh and try again.']);
        }

        $total = (float) $chosen->sum(fn (Service $s) => (float) $s->price);

        if ($total <= 0) {
            return back()->withErrors(['payment' => 'Nothing to pay for — pick at least one extra.']);
        }

        return $this->initializePaystackPayment(
            $request,
            $engagement,
            'engagement',
            $total,
            [
                'addon_service_ids' => $chosen->keys()->values()->all(),
                'addon_prices' => $chosen->map(fn (Service $s) => (float) $s->price)->all(),
            ],
        );
    }

    /**
     * The intake form only exists for an order that has been paid for.
     * Paystack's callback sends the client here after a successful
     * payment, but nothing else stops a client (or a bookmark, or an
     * abandoned checkout) opening /portal/cart/{id}/intake or POSTing to
     * it directly — and a cancelled order has nothing left to collect.
     *
     * Redirects to My Orders with a message instead of a bare 403. Any
     * flash the payment callback set (e.g. "Payment was not successful.")
     * is carried over so that redirect hop doesn't swallow it.
     */
    protected function intakeBlocked(Request $request, Engagement $engagement): ?RedirectResponse
    {
        $engagement->load('serviceOrders');

        $message = match (true) {
            // Refunding cancels the order, so check it first to say "refunded".
            $engagement->refunded => 'This order was refunded, so there is nothing more to fill in.',
            $engagement->status === 'cancelled' => 'This order was cancelled, so there is nothing more to fill in.',
            ! $engagement->paid => "Order {$engagement->reference} hasn't been paid yet. Complete payment from My Orders, then you can fill in the details.",
            default => null,
        };

        if ($message === null) {
            return null;
        }

        $request->session()->reflash();

        return redirect()->route('portal.services.index')->with('error', $message);
    }

    /**
     * The write half of storeIntake(), run inside its transaction: merge
     * the confirmed name/domain, store package- and order-level answers,
     * and attach uploads. Never touches payment state.
     *
     * @param  array<string, mixed>  $validated
     */
    protected function saveIntake(Engagement $engagement, Client $client, array $validated): void
    {
        $engagement->load(['package', 'serviceOrders.service.serviceType:id,name,intake_schema']);
        $plan = $this->intakePlan($engagement);

        // A name/domain confirmed before payment (checkout() stores it on
        // the Engagement) is locked: whatever the form posts back can't
        // replace it. Only a blank one (a cart from before checks were
        // collected up front) can still be typed in here.
        if (array_key_exists('proposed_name', $validated) || array_key_exists('proposed_domain', $validated)) {
            $engagement->update([
                'proposed_name' => filled($engagement->proposed_name)
                    ? $engagement->proposed_name
                    : ($validated['proposed_name'] ?? null),
                'proposed_domain' => filled($engagement->proposed_domain)
                    ? $engagement->proposed_domain
                    : ($validated['proposed_domain'] ?? null),
            ]);
        }

        $headlineValues = [
            'proposed_name' => $engagement->proposed_name,
            'proposed_domain' => $engagement->proposed_domain,
        ];

        // Answers as they'll be stored, so hidden duplicate questions can
        // be filled from the copy the client actually saw (see IntakeDedupe).
        $packageAnswers = $engagement->answers ?? [];

        if ($engagement->package_id !== null) {
            if (! empty($validated['answers'])) {
                $packageAnswers = array_merge($packageAnswers, $validated['answers']);
            }

            foreach ($plan['package_mirrors'] as $key => $from) {
                $value = $this->mirroredValue($from, $headlineValues, $packageAnswers, []);

                if (filled($value) && blank($packageAnswers[$key] ?? null)) {
                    $packageAnswers[$key] = $value;
                }
            }

            if ($packageAnswers !== ($engagement->answers ?? [])) {
                $engagement->update(['answers' => $packageAnswers]);
            }

            foreach ($validated['documents'] ?? [] as $doc) {
                if (empty($doc['file'])) {
                    continue;
                }

                $this->attachIntakeDocument($client->id, $engagement, 'documents/engagement/' . $engagement->id, $doc);
            }
        }

        // First pass: each order's own (visible) answers, so a question
        // asked on one service card can feed the hidden copies on others.
        $orderAnswers = [];
        foreach ($validated['orders'] as $input) {
            $order = $engagement->serviceOrders->firstWhere('id', (int) $input['service_order_id']);
            $orderAnswers[$order->id] = array_merge($order->details['answers'] ?? [], $input['answers'] ?? []);
        }

        foreach ($validated['orders'] as $input) {
            $order = ServiceOrder::where('engagement_id', $engagement->id)
                ->where('id', $input['service_order_id'])
                ->firstOrFail();

            // A finished or cancelled order is closed to the client — same
            // rule ServiceOrderController::updateAnswers()/replace() apply.
            if (! $order->isClientEditable()) {
                continue;
            }

            $answers = $orderAnswers[$order->id];

            foreach ($plan['mirrors'][$order->id] ?? [] as $key => $from) {
                $value = $this->mirroredValue($from, $headlineValues, $packageAnswers, $orderAnswers);

                if (filled($value) && blank($answers[$key] ?? null)) {
                    $answers[$key] = $value;
                }
            }

            // Stamp the order as having been through intake, even when
            // there was nothing to answer — see ServiceOrder::hasIntake().
            $order->update(['details' => array_merge(
                $order->details ?? [],
                $answers !== [] ? ['answers' => $answers] : [],
                ['intake_submitted_at' => now()->toIso8601String()],
            )]);

            foreach ($input['documents'] ?? [] as $doc) {
                if (empty($doc['file'])) {
                    continue;
                }

                $this->attachIntakeDocument($client->id, $order, 'documents/service-order/' . $order->id, $doc);
            }
        }

    }

    /**
     * Attach one uploaded intake file to an Engagement or ServiceOrder,
     * unless the same file is already there. The intake page can be
     * submitted more than once (double-click, retry after a timeout, a
     * second visit), and every submit re-posts the files in its slots —
     * without this check each one adds another copy for the advisor to
     * wade through (and another "document received" notification).
     * "Same" = same slot type, filename and size on the same record; a
     * rejected document doesn't count, so a client can re-send a file the
     * advisor turned down.
     *
     * @param  array{file: UploadedFile, type?: ?string, description?: ?string}  $doc
     */
    protected function attachIntakeDocument(int $clientId, Model $documentable, string $directory, array $doc): void
    {
        /** @var UploadedFile $file */
        $file = $doc['file'];
        $type = $doc['type'] ?? 'other';

        $alreadyThere = Document::query()
            ->where('documentable_type', $documentable::class)
            ->where('documentable_id', $documentable->getKey())
            ->where('type', $type)
            ->where('original_filename', $file->getClientOriginalName())
            ->where('size_bytes', $file->getSize())
            ->where('status', '!=', 'rejected')
            ->exists();

        if ($alreadyThere) {
            return;
        }

        $path = $file->store($directory, 'local');

        Document::create([
            'client_id' => $clientId,
            'documentable_type' => $documentable::class,
            'documentable_id' => $documentable->getKey(),
            'type' => $type,
            'description' => $doc['description'] ?? null,
            'file_path' => $path,
            'original_filename' => $file->getClientOriginalName(),
            'mime_type' => $file->getMimeType(),
            'size_bytes' => $file->getSize(),
            'status' => 'pending',
        ]);
    }

    /** "service id : amount" — how an order line is compared with a cart line. */
    protected function lineKey(int $serviceId, mixed $amount): string
    {
        return $serviceId . ':' . ($amount === null ? 'null' : number_format((float) $amount, 2, '.', ''));
    }

    /**
     * An order is "untouched" while nothing has been paid or is waiting on
     * staff: every line still pending_payment and unpaid, no successful
     * payment, and no bank transfer awaiting confirmation. Abandoned card
     * attempts (pending Paystack payments) don't count against it — the
     * payment step re-verifies and retires those itself.
     */
    protected function isUntouchedUnpaid(Engagement $engagement): bool
    {
        $orders = $engagement->serviceOrders;

        if ($orders->isEmpty() || $orders->contains(fn (ServiceOrder $o) => $o->paid || $o->status !== 'pending_payment')) {
            return false;
        }

        return ! $engagement->payments()
            ->where(fn ($q) => $q
                ->where('status', 'success')
                ->orWhere(fn ($q) => $q->where('status', 'pending')->where('provider', '!=', 'paystack')))
            ->exists();
    }

    /**
     * The client's existing unpaid cart order for exactly this cart —
     * same package, same confirmed name/domain checks, same services at the
     * same prices — or null. A cart that changed (or a price that moved)
     * gets a fresh order instead of silently reusing stale amounts.
     *
     * @param  array{name: string, search_id: int|null, own: bool}|null  $name
     * @param  array{name: string, search_id: int|null, own: bool}|null  $domain
     * @param  list<array{service_id: int, amount: mixed, details: mixed}>  $lines
     */
    protected function reusableCartEngagement(Client $client, ?Package $package, ?array $name, ?array $domain, array $lines): ?Engagement
    {
        $wanted = collect($lines)->map(fn ($l) => $this->lineKey($l['service_id'], $l['amount']))->sort()->values()->all();

        return Engagement::query()
            ->where('client_id', $client->id)
            ->where('source', 'cart')
            ->where('package_id', $package?->id)
            ->where('proposed_name', $name['name'] ?? null)
            ->where('cac_name_search_id', $name['search_id'] ?? null)
            ->where('proposed_domain', $domain['name'] ?? null)
            ->where('domain_name_search_id', $domain['search_id'] ?? null)
            ->with('serviceOrders')
            ->latest('id')
            ->get()
            ->first(fn (Engagement $e) => $this->isUntouchedUnpaid($e)
                && $e->serviceOrders
                    ->map(fn (ServiceOrder $o) => $this->lineKey($o->service_id, $o->amount))
                    ->sort()->values()->all() === $wanted);
    }

    /**
     * Cancel the client's other unpaid cart orders that were never even
     * attempted — no Payment row of any kind — once they are
     * STALE_CART_MINUTES old. An order with any payment attempt on it is
     * left alone on purpose: a "failed" or abandoned card attempt can still
     * be completed later and the webhook would mark the order paid, so it
     * must not be cancelled out from under it.
     */
    protected function retireStaleCartEngagements(Client $client, ?Engagement $keep): void
    {
        Engagement::query()
            ->where('client_id', $client->id)
            ->where('source', 'cart')
            ->when($keep, fn ($q) => $q->whereKeyNot($keep->id))
            ->where('created_at', '<', now()->subMinutes(self::STALE_CART_MINUTES))
            ->whereDoesntHave('payments')
            ->with('serviceOrders')
            ->get()
            ->filter(fn (Engagement $e) => $e->serviceOrders->isNotEmpty()
                && $e->serviceOrders->every(fn (ServiceOrder $o) => ! $o->paid && $o->status === 'pending_payment'))
            ->each(fn (Engagement $e) => $e->serviceOrders()->update(['status' => 'cancelled']));
    }

    /** An add-on is a further charge, so the order it joins must be fully paid and still live. */
    protected function canBuyAddons(Engagement $engagement): bool
    {
        $engagement->loadMissing('serviceOrders');

        return $engagement->serviceOrders->isNotEmpty()
            && $engagement->paid
            && $engagement->status !== 'cancelled';
    }

    /**
     * @return array{package: array, package_mirrors: array, visible: array, mirrors: array}
     */
    protected function intakePlan(Engagement $engagement): array
    {
        $package = $engagement->package;

        // Fields the package card asks outright, above its own questions.
        $headline = [];
        if ($package?->name_search_entity_type !== null || filled($engagement->proposed_name)) {
            $headline['proposed_name'] = 'Proposed business name';
        }
        if ($package?->needs_domain_search || ($package === null && filled($engagement->proposed_domain))) {
            $headline['proposed_domain'] = 'Proposed domain name';
        }

        return IntakeDedupe::plan(
            $package?->intake_questions ?? [],
            $engagement->serviceOrders
                ->mapWithKeys(fn (ServiceOrder $order) => [$order->id => $order->service?->intake_questions ?? []])
                ->all(),
            $headline,
        );
    }

    /**
     * The value a hidden duplicate question should take: whatever the
     * client answered in the copy they were actually shown.
     *
     * @param  array{scope: string, id: int|null, key: string}  $from
     */
    protected function mirroredValue(array $from, array $headlineValues, array $packageAnswers, array $orderAnswers): ?string
    {
        $value = match ($from['scope']) {
            'headline' => $headlineValues[$from['key']] ?? null,
            'package' => $packageAnswers[$from['key']] ?? null,
            'order' => $orderAnswers[$from['id']][$from['key']] ?? null,
            default => null,
        };

        return is_string($value) ? $value : null;
    }
}