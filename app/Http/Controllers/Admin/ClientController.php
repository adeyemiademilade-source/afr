<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\PaymentChargeSetting;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Notifications\ClientOnboardedNotification;
use App\Support\ClientInvoicing;
use App\Support\OrderBilling;
use App\Support\PasswordPolicy;
use App\Support\TemporaryPassword;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class ClientController extends Controller
{
    /** Rows per list (newest first) on the client page — see show(). */
    private const LIST_LIMIT = 25;

    public function index(Request $request): Response
    {
        $clients = Client::query()
            ->withCount('engagements')
            ->with('advisor.user:id,name')
            ->when($request->string('search')->toString(), fn ($q, $search) =>
                $q->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%")
            )
            ->when($request->string('kyc_status')->toString(), fn ($q, $status) =>
                $q->where('kyc_status', $status)
            )
            ->latest()
            ->paginate(20)
            ->withQueryString();

        \App\Support\Attention::flag($clients);

        return Inertia::render('admin/clients/Index', [
            'clients' => $clients,
            'filters' => $request->only(['search', 'kyc_status']),
            'advisors' => Advisor::with('user:id,name')->get(['id', 'user_id', 'title']),
        ]);
    }

    /**
     * The "Add new client" form — the full registration detail an admin
     * fills in when onboarding someone who didn't sign up themselves.
     */
    public function create(): Response
    {
        return Inertia::render('admin/clients/Create', [
            'advisors' => Advisor::with('user:id,name')->get(['id', 'user_id', 'title', 'verification_status']),
            'passwordHint' => PasswordPolicy::hint(),
        ]);
    }

    /**
     * Onboard a client: create their login (role client, email pre-verified
     * — an admin is vouching for the address, and Settings > Security, where
     * they change their password, requires a verified account) and their CRM
     * record in one transaction, then email them a welcome message with
     * their sign-in details and a pointer to changing the password.
     *
     * The password is the one the admin typed, or a generated temporary one.
     * If the welcome email can't be sent (or the admin switched it off), the
     * password is shown once on the client page so it can be passed on
     * another way — it is never stored anywhere readable.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique(User::class, 'email')],
            'phone' => ['nullable', 'string', 'max:30'],
            'date_of_birth' => ['nullable', 'date', 'before:today', 'after:1900-01-01'],
            'address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:120'],
            'state' => ['nullable', 'string', 'max:120'],
            'nationality' => ['nullable', 'string', 'max:100'],
            'occupation' => ['nullable', 'string', 'max:150'],
            'kyc_status' => ['nullable', Rule::in(['pending', 'submitted', 'verified', 'rejected'])],
            'advisor_id' => ['nullable', 'integer', 'exists:advisors,id'],
            'password' => ['nullable', 'string', Password::defaults()],
            'send_welcome' => ['sometimes', 'boolean'],
        ]);

        if (! empty($validated['advisor_id'])) {
            $blocker = Advisor::findOrFail($validated['advisor_id'])->assignmentBlocker(false);

            if ($blocker) {
                throw ValidationException::withMessages(['advisor_id' => $blocker]);
            }
        }

        $password = filled($validated['password'] ?? null) ? $validated['password'] : TemporaryPassword::generate();
        $location = collect([$validated['city'] ?? null, $validated['state'] ?? null])->filter(fn ($v) => filled($v))->implode(', ');

        $client = DB::transaction(function () use ($request, $validated, $password, $location) {
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'] ?? null,
                'password' => $password, // hashed by the model's cast
                'role' => UserRole::Client->value,
                'date_of_birth' => $validated['date_of_birth'] ?? null,
                'address' => $validated['address'] ?? null,
                'city' => $validated['city'] ?? null,
                'state' => $validated['state'] ?? null,
                'nationality' => $validated['nationality'] ?? null,
                'occupation' => $validated['occupation'] ?? null,
            ]);

            // email_verified_at isn't mass-assignable on purpose.
            $user->forceFill(['email_verified_at' => now()])->save();

            // Claims an orphaned CRM row for this address if one exists
            // instead of tripping the unique index on clients.email.
            $client = Client::linkOrCreateForUser($user);

            $client->update([
                'location' => $location !== '' ? $location : $client->location,
                'kyc_status' => $validated['kyc_status'] ?? $client->kyc_status,
                'advisor_id' => $validated['advisor_id'] ?? $client->advisor_id,
                'onboarded_by_user_id' => $request->user()->id,
                'onboarded_at' => now(),
            ]);

            return $client;
        });

        $emailed = $request->boolean('send_welcome', true) && $this->sendWelcome($client, $password);

        $redirect = redirect()->route('admin.clients.show', $client);

        if ($emailed) {
            return $redirect->with('status', "{$client->name} was onboarded and a welcome email was sent to {$client->email}.");
        }

        // Nothing went out — hand the admin the password, once.
        return $redirect
            ->with('status', "{$client->name} was onboarded. No welcome email was sent — share the sign-in details below, or use Resend welcome email.")
            ->with('temporary_password', $password);
    }

    /**
     * Send the welcome email again. The original password was never kept
     * (only its hash), so this sets a fresh temporary one — which replaces
     * whatever the client currently uses to sign in.
     */
    public function resendWelcome(Client $client): RedirectResponse
    {
        $user = $client->user;

        abort_if($user === null, 422, 'This client has no login to send a welcome email for.');

        $password = TemporaryPassword::generate();
        $user->forceFill(['password' => $password])->save();

        if ($this->sendWelcome($client, $password)) {
            return back()->with('status', "Welcome email sent to {$client->email} with a new temporary password.");
        }

        return back()
            ->with('status', 'The email could not be sent. A new temporary password has been set — share it below.')
            ->with('temporary_password', $password);
    }

    /**
     * Sends ClientOnboardedNotification right now (it carries a password, so
     * it is never queued — see the notification). Returns false instead of
     * failing the request when the mail server is unavailable.
     */
    private function sendWelcome(Client $client, string $password): bool
    {
        try {
            $client->user->notifyNow(new ClientOnboardedNotification($password));
            $client->forceFill(['welcome_sent_at' => now()])->saveQuietly();

            return true;
        } catch (Throwable $e) {
            report($e);

            return false;
        }
    }

    /**
     * Full picture of a single client for admin: profile + primary advisor,
     * every case (engagement) AND standalone service order, payments,
     * documents, compliance obligations and custom-quote requests, plus
     * headline stats. Lists are capped at LIST_LIMIT (newest first) with the
     * true totals in `counts`, so a long-standing client doesn't ship
     * hundreds of rows to the browser.
     */
    public function show(Client $client): Response
    {
        $client->load(['user:id,name,email', 'advisor.user:id,name']);

        // serviceOrders must be eager-loaded: Engagement::status / amount /
        // paid are computed from them (see Engagement's accessors).
        $chargeSettings = PaymentChargeSetting::current();

        $engagements = $client->engagements()
            ->with(['package:id,name', 'advisor.user:id,name', 'serviceOrders.service:id,name'])
            ->latest()
            ->get()
            ->map(function (Engagement $e) use ($chargeSettings) {
                $block = OrderBilling::blockReason($e);
                $billing = $e->serviceOrders->where('status', '!=', 'cancelled')->isNotEmpty()
                    && $e->serviceOrders->where('status', '!=', 'cancelled')->every(fn ($o) => $o->amount !== null)
                    ? OrderBilling::summary($e, $chargeSettings)
                    : null;
                $firstInvoice = $e->serviceOrders->map(fn ($o) => $o->details['invoice'] ?? null)->filter()->first();

                return [
                    // What the Record payment and Send invoice actions use.
                    'service_name' => $e->package?->name ?? 'Service bundle',
                    'service_names' => $e->serviceOrders->where('status', '!=', 'cancelled')->map(fn ($o) => $o->service?->name)->filter()->values(),
                    // Each live service with its price — the bundle editor's rows.
                    'services' => $e->serviceOrders->where('status', '!=', 'cancelled')->map(fn ($o) => [
                        'order_id' => $o->id,
                        'service_id' => $o->service_id,
                        'name' => $o->service?->name ?? 'Service',
                        'reference' => $o->reference,
                        'amount' => $o->amount,
                    ])->values(),
                    'edit_block_reason' => OrderBilling::editBlockReason($e),
                    'due' => $billing['due'] ?? null,
                    'vat' => $billing['vat'] ?? null,
                    'amount_paid' => $billing['paid'] ?? 0,
                    'remaining' => $billing['remaining'] ?? null,
                    'payment_block_reason' => $block,
                    'invoiceable' => $block === null,
                    'invoice_sent_at' => $firstInvoice['sent_at'] ?? null,
                    'invoice_reference' => $firstInvoice['reference'] ?? null,
                ] + [
                'id' => $e->id,
                'reference' => $e->reference,
                'package_name' => $e->package?->name,
                'status' => $e->status,
                'amount' => $e->amount,
                'paid' => $e->paid,
                'refunded' => $e->refunded,
                // Some of its filings are still waiting on a quote.
                'awaiting_quote' => $e->serviceOrders->contains(
                    fn (ServiceOrder $o) => $o->amount === null && $o->status !== 'cancelled'
                ),
                'advisor_name' => $e->advisor?->user?->name,
                'created_at' => $e->created_at,
                ];
            })->values();

        // Orders bought on their own from the services marketplace — they
        // belong to no engagement, so the engagements list never shows them.
        $orders = $client->serviceOrders()
            ->whereNull('engagement_id')
            ->with(['service:id,name', 'advisor.user:id,name'])
            ->latest()
            ->get()
            ->map(function (ServiceOrder $o) use ($chargeSettings) {
                // Only a priced order has a total to bill or pay against.
                $billing = $o->amount !== null ? OrderBilling::summary($o, $chargeSettings) : null;

                return [
                    'id' => $o->id,
                    'reference' => $o->reference,
                    'service_name' => $o->service?->name,
                    'status' => $o->status,
                    'amount' => $o->amount,
                    'paid' => (bool) $o->paid,
                    'refunded' => $o->refunded_at !== null,
                    'advisor_name' => $o->advisor?->user?->name,
                    'created_at' => $o->created_at,
                    // What the Record payment and Send invoice actions use.
                    'due' => $billing['due'] ?? null,
                    'vat' => $billing['vat'] ?? null,
                    'amount_paid' => $billing['paid'] ?? 0,
                    'remaining' => $billing['remaining'] ?? null,
                    'payment_block_reason' => OrderBilling::blockReason($o),
                    'invoiceable' => $o->amount !== null && ! $o->paid && $o->refunded_at === null
                        && ! in_array($o->status, ['cancelled', 'completed'], true),
                    'invoice_sent_at' => $o->details['invoice']['sent_at'] ?? null,
                    'invoice_reference' => $o->details['invoice']['reference'] ?? null,
                ];
            })->values();

        $payments = $client->payments()
            ->with('payable')
            ->latest()
            ->limit(self::LIST_LIMIT)
            ->get()
            ->map(fn ($p) => [
                'id' => $p->id,
                'reference' => $p->reference,
                'amount' => $p->amount,
                'type' => $p->type,
                'provider' => $p->provider,
                'status' => $p->status,
                'paid_at' => $p->paid_at,
                'created_at' => $p->created_at,
                'payable_kind' => $p->payable instanceof Engagement ? 'engagement'
                    : ($p->payable instanceof ServiceOrder ? 'service-order' : null),
                'payable_id' => $p->payable?->id,
                'payable_reference' => $p->payable?->reference,
            ])->values();

        $documents = $client->documents()
            ->latest()
            ->limit(self::LIST_LIMIT)
            ->get(['id', 'reference', 'type', 'status', 'original_filename', 'uploaded_by', 'uploaded_by_user_id', 'created_at'])
            ->map(fn ($d) => [
                'id' => $d->id,
                'reference' => $d->reference,
                'type' => $d->type,
                'status' => $d->status,
                'original_filename' => $d->original_filename,
                'source' => $d->source,
                'created_at' => $d->created_at,
            ])->values();

        $obligations = $client->complianceObligations()
            ->orderBy('due_date')
            ->limit(self::LIST_LIMIT)
            ->get()
            ->map(fn ($o) => [
                'id' => $o->id,
                'reference' => $o->reference,
                'type' => $o->type,
                'status' => $o->status,
                'due_date' => $o->due_date?->toDateString(),
            ])->values();

        $quoteRequests = $client->quoteRequests()
            ->latest()
            ->limit(10)
            ->get()
            ->map(fn ($q) => [
                'id' => $q->id,
                'reference' => $q->reference,
                'status' => $q->status,
                'service_count' => $q->service_count,
                'created_at' => $q->created_at,
            ])->values();

        $allOrders = fn () => $client->serviceOrders();

        return Inertia::render('admin/clients/Show', [
            'client' => $client,
            'engagements' => $engagements,
            'orders' => $orders,
            'payments' => $payments,
            'documents' => $documents,
            'obligations' => $obligations,
            'quoteRequests' => $quoteRequests,
            'stats' => [
                'engagements' => $engagements->count(),
                // Every filing, inside a case or standalone.
                'service_orders' => $allOrders()->count(),
                'open_orders' => $allOrders()->whereNotIn('status', ['completed', 'cancelled'])->count(),
                'lifetime_value' => $client->lifetime_value,
                // Priced orders still waiting on payment.
                'outstanding' => (float) $allOrders()
                    ->where('status', 'pending_payment')
                    ->where('paid', false)
                    ->whereNotNull('amount')
                    ->sum('amount'),
                'documents_pending' => $client->documents()->where('status', 'pending')->count(),
                'obligations_overdue' => $client->complianceObligations()->where('status', 'overdue')->count(),
            ],
            'counts' => [
                'payments' => $client->payments()->count(),
                'documents' => $client->documents()->count(),
                'obligations' => $client->complianceObligations()->count(),
            ],
            'limit' => self::LIST_LIMIT,
            'advisors' => Advisor::with('user:id,name')->get(['id', 'user_id', 'title', 'verification_status']),
            // Catalogue for the "Add service" form (prefilled with list price).
            'services' => Service::query()
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'price']),
            'vat' => ['enabled' => (bool) $chargeSettings->vat_enabled, 'rate' => $chargeSettings->effectiveVatRate()],
            'invoiceable_count' => ClientInvoicing::invoiceable($client)->count() + ClientInvoicing::invoiceableBundles($client)->count(),
            'onboarded' => [
                'at' => $client->onboarded_at,
                'by' => $client->onboardedBy?->name,
                'welcome_sent_at' => $client->welcome_sent_at,
                'has_login' => $client->user !== null,
            ],
            // Shown once, right after onboarding / resend when no email went out.
            'temporary_password' => session()->pull('temporary_password'),
        ]);
    }

    public function update(Request $request, Client $client): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:30'],
            'location' => ['sometimes', 'nullable', 'string', 'max:120'],
            'kyc_status' => ['sometimes', 'in:pending,submitted,verified,rejected'],
        ]);

        $client->update($validated);

        return back()->with('status', 'Client updated.');
    }

    /**
     * Assigns (or clears) the client's primary advisor — the point of
     * contact shown on the client-portal advisor/chat page. Separate
     * from the per-order advisor_id fields on Engagement/BrandingOrder/
     * etc., which govern who does the work on a specific order.
     */
    public function assignAdvisor(Request $request, Client $client): RedirectResponse
    {
        $validated = $request->validate([
            'advisor_id' => ['nullable', 'exists:advisors,id'],
        ]);

        // Unassigning (null) is always allowed; assigning to an advisor
        // requires their profile to be verified first — mirrors the
        // vendor verification guard in JobAssignmentController::store.
        if ($validated['advisor_id'] ?? null) {
            $advisor = Advisor::findOrFail($validated['advisor_id']);

            abort_if(
                $advisor->verification_status !== 'verified',
                422,
                'This advisor cannot be assigned clients yet, pending a review of their profile.'
            );
        }

        $client->update(['advisor_id' => $validated['advisor_id'] ?? null]);

        return back()->with('status', 'Advisor assignment updated.');
    }

    public function destroy(Client $client): RedirectResponse
    {
        $client->delete();

        return back()->with('status', 'Client removed.');
    }
}