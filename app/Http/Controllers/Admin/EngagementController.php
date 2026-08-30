<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\Engagement;
use App\Models\JobAssignment;
use App\Models\Package;
use App\Models\ServiceOrder;
use App\Models\Vendor;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class EngagementController extends Controller
{
    public function index(Request $request): Response
    {
        $view = $request->string('view')->toString() ?: 'list';

        $query = Engagement::query()
            ->with([
                'client:id,name',
                'advisor:id,title',
                'advisor.user:id,name',
                'package:id,name,service_type',
                // status/amount/paid/documents_* are computed from these —
                // required on every row, list or board.
                'serviceOrders.service:id,name',
                'serviceOrders.documents',
            ])
            ->when($request->string('sla_status')->toString(), fn ($q, $sla) =>
                $q->where('sla_status', $sla)
            )
            // status is no longer a column — filter on the rollup by
            // checking the underlying serviceOrders instead. "completed"
            // additionally requires every non-cancelled order be done,
            // matching Engagement::status()'s rollup logic.
            ->when($request->string('status')->toString(), function ($q, $status) {
                $q->whereHas('serviceOrders', fn ($sq) => $sq->where('status', $status));

                if ($status === 'completed') {
                    $q->whereDoesntHave('serviceOrders', fn ($sq) => $sq->whereNotIn('status', ['completed', 'cancelled']));
                }
            })
            ->latest();

        $engagements = $view === 'board' ? null : $query->paginate(20)->withQueryString();
        $boardEngagements = $view === 'board' ? $query->get() : null;

        // Attach each engagement's current vendor assignment (if any) —
        // same approach used for branding/digital-marketing orders, no
        // morphMany relation needed on Engagement itself. Covers both
        // the list view (paginated) and board view (plain collection).
        $ids = $view === 'board'
            ? $boardEngagements->pluck('id')
            : collect($engagements->items())->pluck('id');

        $assignments = JobAssignment::where('assignable_type', Engagement::class)
            ->whereIn('assignable_id', $ids)
            ->with('vendor:id,name')
            ->latest()
            ->get()
            ->unique('assignable_id')
            ->keyBy('assignable_id');

        if ($view === 'board') {
            $boardEngagements->each(fn ($e) => $e->vendor_assignment = $assignments->get($e->id));
        } else {
            $engagements->getCollection()->each(fn ($e) => $e->vendor_assignment = $assignments->get($e->id));
        }

        return Inertia::render('admin/engagements/Index', [
            // Board view needs every matching engagement grouped by status,
            // not one paginated page, so it skips paginate() entirely.
            'engagements' => $engagements,
            'boardEngagements' => $boardEngagements,
            'view' => $view,
            'filters' => $request->only(['status', 'sla_status']),
            'vendors' => Vendor::where('is_active', true)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'advisor_id' => ['nullable', 'exists:advisors,id'],
            'package_id' => ['required', 'exists:packages,id'],
            'notes' => ['nullable', 'string'],
        ]);

        $package = Package::with('services')->findOrFail($validated['package_id']);

        abort_if(
            $package->services->isEmpty(),
            422,
            'This package has no services configured — contact support.'
        );

        DB::transaction(function () use ($validated, $package) {
            $engagement = Engagement::create([
                'client_id' => $validated['client_id'],
                'advisor_id' => $validated['advisor_id'] ?? null,
                'package_id' => $package->id,
                'sla_status' => 'on_track',
                'notes' => $validated['notes'] ?? null,
            ]);

            foreach ($package->services as $service) {
                $unitPrice = $service->pivot->price_override ?? $service->price;

                ServiceOrder::create([
                    'client_id' => $engagement->client_id,
                    'engagement_id' => $engagement->id,
                    'advisor_id' => $engagement->advisor_id,
                    'service_id' => $service->id,
                    'status' => 'pending_payment',
                    'amount' => $unitPrice * $service->pivot->quantity,
                    'paid' => false,
                    'details' => ['documents_required' => 0],
                ]);
            }
        });

        return back()->with('status', 'Engagement created.');
    }

    /**
     * NOTE — documents_required (previously validated here) is dropped:
     * it's no longer a single count set at creation time, it's per-order
     * (see ServiceOrder.details.documents_required), set once an advisor
     * scopes each individual filing.
     *
     * status is no longer a column on Engagement — a status update here
     * is a bulk convenience action that pushes the coarse status onto
     * every one of this engagement's non-cancelled serviceOrders. Per-
     * filing status (including the richer CAC sub_status) is managed on
     * the individual ServiceOrder, same as branding/virtual-address/
     * digital-marketing already do.
     */
    public function update(Request $request, Engagement $engagement): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'in:pending_payment,in_progress,completed,cancelled'],
            'sla_status' => ['sometimes', 'in:on_track,at_risk,breached'],
            'notes' => ['sometimes', 'nullable', 'string'],
        ]);

        $status = $validated['status'] ?? null;
        unset($validated['status']);

        $engagement->update($validated);

        if ($status) {
            // Saved individually rather than one mass update() call —
            // a mass update via the query builder doesn't fire Eloquent
            // model events, and ServiceOrder's "completed" transition
            // needs those to fire (see ComplianceObligationGenerator,
            // hooked from ServiceOrder::booted()). The set here is
            // bounded by one engagement's bundle size, so N individual
            // saves is not a real cost.
            $engagement->serviceOrders()
                ->where('status', '!=', 'cancelled')
                ->get()
                ->each(fn (ServiceOrder $order) => $order->update(['status' => $status]));

            if ($status === 'completed' && ! $engagement->completed_at) {
                $engagement->update(['completed_at' => now()]);
            }
        }

        return back()->with('status', 'Engagement updated.');
    }

    /**
     * ASSUMPTION — Advisor::activeEngagements() (not uploaded) almost
     * certainly filters Engagement by the status column this task just
     * dropped. That relation/scope needs updating on the Advisor model
     * itself (e.g. to whereHas('serviceOrders', ...)) or this capacity
     * check will throw. Flagging rather than guessing at Advisor.php's
     * real content.
     */
    public function assignAdvisor(Request $request, Engagement $engagement): RedirectResponse
    {
        $validated = $request->validate([
            'advisor_id' => ['required', 'exists:advisors,id'],
        ]);

        $advisor = Advisor::findOrFail($validated['advisor_id']);

        if ($advisor->activeEngagements()->count() >= $advisor->max_cases) {
            return back()->withErrors(['advisor_id' => 'This advisor is already at capacity.']);
        }

        $engagement->update(['advisor_id' => $advisor->id]);

        // Keep each still-open serviceOrder's advisor_id in sync — the
        // child orders are what admin ServiceOrder tooling actually
        // filters/assigns work from.
        $engagement->serviceOrders()->whereNull('advisor_id')->update(['advisor_id' => $advisor->id]);

        return back()->with('status', 'Advisor assigned.');
    }

    public function destroy(Engagement $engagement): RedirectResponse
    {
        $engagement->delete();

        return back()->with('status', 'Engagement removed.');
    }
}