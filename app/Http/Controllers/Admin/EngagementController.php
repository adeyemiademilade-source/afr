<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Concerns\GuardsVendorMutations;
use App\Models\Advisor;
use App\Models\CaseNote;
use App\Models\DocumentRequest;
use App\Models\Engagement;
use App\Models\JobAssignment;
use App\Models\Package;
use App\Models\ServiceOrder;
use App\Models\Vendor;
use App\Support\CaseActivityFeed;
use App\Support\CaseDiscussion;
use App\Support\DocumentRequests;
use App\Support\IntakeAnswers;
use App\Support\OrderComments;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class EngagementController extends Controller
{
    use GuardsVendorMutations;

    public function index(Request $request): Response
    {
        // A listing endpoint has no single record to scope ownership to
        // — this is the whole book across every client, so it's a hard
        // deny rather than an ownership check. See VendorJobController
        // for the vendor's actual "my work" equivalent.
        $this->denyVendor();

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
            // Global search (see SearchController::searchStaff) has no
            // dedicated engagement show page to link to, so it deep-links
            // here with the matched reference instead — same
            // reference/proposed_name/client-name match SearchController
            // itself runs, just re-applied so the list actually narrows
            // down to that one record instead of showing everything.
            ->when($request->string('q')->toString(), function ($q, $term) {
                $q->where(function ($sub) use ($term) {
                    $sub->where('reference', 'like', "%{$term}%")
                        ->orWhere('proposed_name', 'like', "%{$term}%")
                        ->orWhereHas('client', fn ($cq) => $cq->where('name', 'like', "%{$term}%"));
                });
            })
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

        \App\Support\Attention::flag($engagements);
        \App\Support\Attention::flag($boardEngagements);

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

    /**
     * Everything the case-detail view needs — this engagement never had
     * one before (only the list + inline edit in Index()); the client
     * portal and the advisor's own case view (AdvisorCaseController::show,
     * admin/dashboards/advisor-case-show) already had the equivalent.
     */
    public function show(Request $request, Engagement $engagement): Response
    {
        $this->assertVendorOwnsRecord($engagement);

        $engagement->load([
            'client:id,name,email,phone',
            'advisor.user:id,name',
            'package:id,name,service_type',
            // Case-level documents (not tied to one filing) plus each
            // filing's own. uploader.user tags who provided a staff
            // upload — Document::source(), same distinction every other
            // order page this session uses.
            'documents.uploader.user:id,name',
            'payments',
            'complianceObligations',
            // The working log for this case — both the assigned
            // advisor's own entries and admin's (see addNote() below);
            // both relations are loaded so CaseNote::author_name can
            // resolve either without an extra query per note.
            'caseNotes.author.user:id,name',
            'caseNotes.authoredByUser:id,name',
            // Full service rows (not just id/name): comment targets label
            // filing documents from each service's required-docs schema.
            'serviceOrders.service',
            'serviceOrders.advisor.user:id,name',
            'serviceOrders.documents.uploader.user:id,name',
            'serviceOrders.payments',
        ]);

        // No dedicated relation for an engagement's own vendor assignment
        // — same lookup index() and Admin\ServiceOrderController::show()
        // already use for their vendor_assignment.
        $engagement->vendor_assignment = JobAssignment::where('assignable_type', Engagement::class)
            ->where('assignable_id', $engagement->id)
            ->with('vendor:id,name')
            ->latest()
            ->first();

        // What the client answered when ordering, labelled with the
        // question text, plus the CAC name-search / domain-search
        // confirmation the wizard captured outside the schema. Same
        // pairing helper the client's own registration view and the
        // service-order admin page use, so all three stay in sync if a
        // package's intake schema changes.
        $intake = IntakeAnswers::resolve(
            $engagement->package?->intake_questions ?? [],
            $engagement->answers ?? [],
            [
                'proposed_name' => $engagement->proposed_name,
                'proposed_domain' => $engagement->proposed_domain,
            ],
        );

        return Inertia::render('admin/engagements/Show', [
            'engagement' => $engagement,
            'intake' => $intake,
            // Threads the client started on this order's documents and
            // answers, for staff to read and reply to. Needs the
            // package/documents/filings loaded above.
            'comment_threads' => OrderComments::threadsForAdmin($engagement, $request->user()->id),
            // Internal audit trail: admin/staff only (vendors reach this page too).
            'activity' => in_array($request->user()->role, ['admin', 'staff'], true)
                ? CaseActivityFeed::forEngagement($engagement)
                : [],
            // Internal discussion with the advisors on the case: admin/staff only.
            'can_discuss' => in_array($request->user()->role, ['admin', 'staff'], true),
            'discussion' => in_array($request->user()->role, ['admin', 'staff'], true)
                ? CaseDiscussion::forEngagement($engagement, $request->user()->id)
                : [],
            'discussion_filings' => $engagement->serviceOrders
                ->map(fn ($o) => ['id' => $o->id, 'label' => trim($o->reference . ' · ' . ($o->service?->name ?? ''), ' ·')])
                ->values(),
            // Documents admin/staff (or the advisor) have asked the client for and
            // that are still unanswered — on the case itself or any of its filings.
            'can_request_documents' => in_array($request->user()->role, ['admin', 'staff'], true),
            'document_requests' => in_array($request->user()->role, ['admin', 'staff'], true)
                ? DocumentRequests::payloads(
                    DocumentRequest::open()
                        ->where(function ($q) use ($engagement) {
                            $q->where(fn ($w) => $w->where('documentable_type', Engagement::class)->where('documentable_id', $engagement->id))
                                ->orWhere(fn ($w) => $w->where('documentable_type', ServiceOrder::class)
                                    ->whereIn('documentable_id', $engagement->serviceOrders->pluck('id')));
                        })
                        ->latest()
                        ->get(),
                    fn (DocumentRequest $r) => url("/admin/engagements/{$engagement->id}/document-requests/{$r->id}"),
                    $engagement->serviceOrders
                        ->mapWithKeys(fn ($o) => [$o->id => trim($o->reference . ' · ' . ($o->service?->name ?? ''), ' ·')])
                        ->all()
                )
                : [],
            'advisors' => $this->advisorOptions(),
            'vendors' => Vendor::where('is_active', true)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->denyVendor();

        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'advisor_id' => ['nullable', 'exists:advisors,id'],
            'package_id' => ['required', 'exists:packages,id'],
            'notes' => ['nullable', 'string'],
        ]);

        // Creating a case with an advisor already on it is an assignment too —
        // same verification + capacity rule as assignAdvisor().
        if (! empty($validated['advisor_id'])) {
            $blocker = Advisor::findOrFail($validated['advisor_id'])->assignmentBlocker();

            if ($blocker) {
                throw ValidationException::withMessages(['advisor_id' => $blocker]);
            }
        }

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
                ServiceOrder::create([
                    'client_id' => $engagement->client_id,
                    'engagement_id' => $engagement->id,
                    'advisor_id' => $engagement->advisor_id,
                    'service_id' => $service->id,
                    'status' => 'pending_payment',
                    'amount' => $service->packageLineAmount(),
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
        $this->assertVendorOwnsRecord($engagement);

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
        $this->denyVendor();

        $validated = $request->validate([
            'advisor_id' => ['required', 'exists:advisors,id'],
        ]);

        $advisor = Advisor::findOrFail($validated['advisor_id']);

        // Verified + under capacity (see Advisor::assignmentBlocker()). Re-saving
        // the advisor who already owns the case isn't a new assignment, so a
        // full advisor isn't blocked from keeping their own case.
        if ((int) $engagement->advisor_id !== (int) $advisor->id) {
            $blocker = $advisor->assignmentBlocker();

            if ($blocker) {
                throw ValidationException::withMessages(['advisor_id' => $blocker]);
            }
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
        $this->denyVendor();

        $engagement->delete();

        return back()->with('status', 'Engagement removed.');
    }

    /**
     * Admin's own entry into the same working log the assigned advisor
     * writes to from their own case view (CaseNote /
     * AdvisorCaseController::addNote()) — same table, same append-only
     * shape, tagged as admin-authored via created_by_user_id rather than
     * created_by (see the CaseNote model doc comment for why).
     */
    public function addNote(Request $request, Engagement $engagement): RedirectResponse
    {
        $this->denyVendor();

        $validated = $request->validate([
            'content' => ['required', 'string', 'max:5000'],
        ]);

        CaseNote::create([
            'engagement_id' => $engagement->id,
            'created_by_user_id' => Auth::id(),
            'content' => $validated['content'],
        ]);

        return back()->with('status', 'Note added.');
    }

    /**
     * Flattened { id, name } list for the advisor select — mirrors
     * Admin\ServiceOrderController::advisorOptions() exactly (kept as a
     * separate copy rather than a shared trait/helper, since that's the
     * existing pattern in this controller family).
     */
    private function advisorOptions()
    {
        return Advisor::with('user:id,name')
            ->get(['id', 'user_id'])
            ->map(fn ($advisor) => [
                'id' => $advisor->id,
                'name' => $advisor->user?->name ?? 'Unknown',
            ])
            ->values();
    }
}