<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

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
        $engagements = $client->engagements()
            ->with(['package:id,name', 'advisor.user:id,name', 'serviceOrders'])
            ->latest()
            ->get()
            ->map(fn (Engagement $e) => [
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
            ])->values();

        // Orders bought on their own from the services marketplace — they
        // belong to no engagement, so the engagements list never shows them.
        $orders = $client->serviceOrders()
            ->whereNull('engagement_id')
            ->with(['service:id,name', 'advisor.user:id,name'])
            ->latest()
            ->get()
            ->map(fn (ServiceOrder $o) => [
                'id' => $o->id,
                'reference' => $o->reference,
                'service_name' => $o->service?->name,
                'status' => $o->status,
                'amount' => $o->amount,
                'paid' => (bool) $o->paid,
                'refunded' => $o->refunded_at !== null,
                'advisor_name' => $o->advisor?->user?->name,
                'created_at' => $o->created_at,
            ])->values();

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