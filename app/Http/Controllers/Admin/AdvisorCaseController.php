<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\CaseNote;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\Engagement;
use App\Models\OrderComment;
use App\Models\ServiceOrder;
use App\Support\AdvisorCases;
use App\Notifications\DocumentsRequestedNotification;
use App\Notifications\OrderCommentNotification;
use App\Support\CaseActivityFeed;
use App\Support\CaseDiscussion;
use App\Support\DocumentRequests;
use App\Support\IntakeAnswers;
use App\Support\OrderComments;
use App\Support\CaseActivityLog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Advisor's own view of the work admin has handed them — mirrors
 * VendorJobController one-for-one: a scoped work queue (index), a single
 * case's detail page (show) with everything needed to progress it, and the
 * actions that actually resolve it (per-order status, document review,
 * notes, a "mark resolved" shortcut).
 *
 * "Assigned" covers every way admin can assign work (see
 * App\Support\AdvisorCases for the full rules):
 *   - an Engagement given to the advisor           (they own the whole case)
 *   - individual service orders given to them      (they see/work only those
 *     filings; a standalone order with no engagement is its own one-order case)
 *
 * An advisor never creates or claims work themselves; every method here
 * scopes to $request->user()->advisor's OWN work, the same "only ever your
 * own, never even readable otherwise" guarantee VendorJobController gives
 * vendors.
 *
 * Routes (routes/admin.php, all role:agent):
 *   GET   my-cases
 *   GET   my-cases/{engagement}
 *   PATCH my-cases/{engagement}/service-orders/{serviceOrder}
 *   PATCH my-cases/{engagement}/resolve
 *   POST  my-cases/{engagement}/notes
 *   GET   my-cases/orders/{serviceOrder}            (standalone order)
 *   PATCH my-cases/orders/{serviceOrder}
 *   PATCH my-cases/orders/{serviceOrder}/resolve
 *   PATCH my-cases/documents/{document}/approve
 *   PATCH my-cases/documents/{document}/reject
 *   GET   my-cases/documents/{document}/preview
 */
class AdvisorCaseController extends Controller
{
    /**
     * Status values an advisor can move a service order to themselves.
     * Deliberately narrower than the full set EngagementController
     * validates against (pending_payment,in_progress,completed,cancelled)
     * — pending_payment is payment-driven and cancelled is an admin
     * decision, neither is something an advisor sets from their case
     * view.
     */
    private const ADVISOR_SETTABLE_STATUSES = ['in_progress', 'completed'];

    public function index(Request $request): Response
    {
        $advisor = $this->advisor($request);

        // Search / filter / sort / paging happen here (AdvisorCases::listing),
        // so the page receives one page of rows, not every case.
        return Inertia::render('admin/dashboards/advisor-cases', AdvisorCases::listing(
            $advisor,
            $request->only(['q', 'status', 'sort', 'page'])
        ));
    }

    public function show(Request $request, Engagement $engagement): Response
    {
        $advisor = $this->authorizeInvolvement($request, $engagement);
        $owner = AdvisorCases::owns($engagement, $advisor);

        $engagement->load([
            'client:id,name,email,phone',
            'package:id,name,service_type',
            // The whole service row + its type (not just id,name): the service's
            // intake questions come from its intake_schema / its type's, and
            // orderPayload() pairs them with the answers stored on the order.
            'serviceOrders.service.serviceType:id,name,slug,intake_schema',
            'serviceOrders.documents' => fn ($q) => $q->latest(),
            'serviceOrders.documentRequests' => fn ($q) => $q->open()->latest(),
        ]);

        // Owner: every filing + case-level documents + the shared working
        // log. Order-level advisor: just their own filings, nothing else.
        $orders = AdvisorCases::visibleOrders($engagement, $advisor);

        $notes = collect();
        $caseDocuments = collect();

        if ($owner) {
            $engagement->load([
                'documents' => fn ($q) => $q->latest(), // case-level documents, not tied to one service order
                // Both the advisor's own notes and any admin-authored ones
                // (see CaseNote::author_name / Admin\EngagementController::
                // addNote()) — both relations loaded so the accessor can
                // resolve either without an extra query per note.
                'caseNotes.author.user:id,name',
                'caseNotes.authoredByUser:id,name',
                'documentRequests' => fn ($q) => $q->open()->latest(),
            ]);

            $notes = $engagement->caseNotes->map(fn (CaseNote $n) => [
                'id' => $n->id,
                'content' => $n->content,
                // Resolves an admin-authored note's real name too now
                // (was advisor-only before, silently null otherwise —
                // see CaseNote::author_name).
                'author_name' => $n->author_name,
                'created_at' => $n->created_at,
            ]);

            $caseDocuments = $engagement->documents->map(fn (Document $d) => $this->documentPayload($d));
        }

        return Inertia::render('admin/dashboards/advisor-case-show', [
            'case' => [
                'kind' => 'engagement',
                'partial' => ! $owner,
                'id' => $engagement->id,
                'reference' => $engagement->reference,
                'status' => $owner ? $engagement->status : AdvisorCases::rollupStatus($orders),
                'sla_status' => $owner ? $engagement->sla_status : null,
                'created_at' => $engagement->created_at,
                'completed_at' => $engagement->completed_at,
                'client' => [
                    'name' => $engagement->client?->name,
                    'email' => $engagement->client?->email,
                    'phone' => $engagement->client?->phone,
                ],
                'client_id' => $engagement->client_id,
                'service_name' => $engagement->package?->name,
                'intake' => $this->pairIntake($engagement->package?->intake_questions ?? [], $engagement->answers ?? []),
                // Threads the client started on the case-level answers / case documents.
                // Only the case's owner can reply to them.
                'comment_threads' => $owner ? OrderComments::threadsForAdmin($engagement, $request->user()->id) : [],
                'proposed_name' => $engagement->proposed_name,
                'proposed_domain' => $engagement->proposed_domain,
                'service_orders' => $orders->map(fn (ServiceOrder $o) => $this->orderPayload(
                    $o,
                    route('admin.advisor.cases.service-orders.update', [$engagement->id, $o->id]),
                    $request->user()->id
                ))->values(),
                'case_documents' => $caseDocuments,
                // Open "please send us X" asks on the case itself (owner only).
                'case_requests' => $owner ? $this->requestsPayload($engagement->documentRequests) : [],
                'notes' => $notes,
                // Audit trail — the owner sees the whole case, a partial
                // advisor only their own filings (CaseActivityFeed).
                'activity' => CaseActivityFeed::forAdvisorOnEngagement($engagement, $advisor),
                // Internal discussion — the owner reads all of it, a partial
                // advisor the case-wide messages and those on their filings.
                'discussion' => CaseDiscussion::forAdvisorOnEngagement($engagement, $advisor, $request->user()->id),
                // URLs come from the server so the page never depends on the
                // static ziggy.js knowing these routes.
                'urls' => [
                    'resolve' => route('admin.advisor.cases.resolve', $engagement->id),
                    'comments' => $owner ? route('admin.advisor.cases.comments.store', $engagement->id) : null,
                    'notes' => $owner ? route('admin.advisor.cases.notes.store', $engagement->id) : null,
                    'approve_pending' => url("/admin/my-cases/{$engagement->id}/documents/approve-pending"),
                    'request_document' => url("/admin/my-cases/{$engagement->id}/document-requests"),
                    // Case-level asks are the owner's; a partial advisor asks per filing.
                    'discussion' => url("/admin/my-cases/{$engagement->id}/discussion"),
                    'request_case_document' => $owner ? url("/admin/my-cases/{$engagement->id}/document-requests") : null,
                ],
            ],
        ]);
    }

    /**
     * Detail page for a standalone service order assigned straight to the
     * advisor (no engagement). Same page as show(), with a single filing.
     */
    public function showOrder(Request $request, ServiceOrder $serviceOrder): Response|RedirectResponse
    {
        $advisor = $this->advisor($request);

        abort_unless(AdvisorCases::orderIsMine($serviceOrder, $advisor), 403);

        // Part of an engagement? Then the case page is the right home for it.
        if ($serviceOrder->engagement_id) {
            return redirect()->route('admin.advisor.cases.show', $serviceOrder->engagement_id);
        }

        $serviceOrder->load([
            'client:id,name,email,phone',
            'service.serviceType:id,name,slug,intake_schema', // whole service: its intake questions are needed
            'documents' => fn ($q) => $q->latest(),
            'documentRequests' => fn ($q) => $q->open()->latest(),
        ]);

        return Inertia::render('admin/dashboards/advisor-case-show', [
            'case' => [
                'kind' => 'order',
                'partial' => false,
                'id' => $serviceOrder->id,
                'reference' => $serviceOrder->reference,
                'status' => $serviceOrder->status,
                'sla_status' => null,
                'created_at' => $serviceOrder->created_at,
                'completed_at' => null,
                'client' => [
                    'name' => $serviceOrder->client?->name,
                    'email' => $serviceOrder->client?->email,
                    'phone' => $serviceOrder->client?->phone,
                ],
                'client_id' => $serviceOrder->client_id,
                'service_name' => $serviceOrder->service?->name,
                'intake' => [],
                'proposed_name' => null,
                'proposed_domain' => null,
                'service_orders' => [
                    $this->orderPayload($serviceOrder, route('admin.advisor.cases.orders.update', $serviceOrder->id), $request->user()->id),
                ],
                'comment_threads' => [],
                'case_documents' => [],
                'case_requests' => [],
                'activity' => CaseActivityFeed::forOrder($serviceOrder),
                'discussion' => CaseDiscussion::forOrder($serviceOrder, $request->user()->id),
                // The shared case log hangs off an engagement, which a
                // standalone order doesn't have — the filing's own Notes
                // field covers it.
                'notes' => [],
                'urls' => [
                    'comments' => null,
                    'resolve' => route('admin.advisor.cases.orders.resolve', $serviceOrder->id),
                    'notes' => null,
                    'approve_pending' => url("/admin/my-cases/orders/{$serviceOrder->id}/documents/approve-pending"),
                    'request_document' => url("/admin/my-cases/orders/{$serviceOrder->id}/document-requests"),
                    'request_case_document' => null,
                    'discussion' => url("/admin/my-cases/orders/{$serviceOrder->id}/discussion"),
                ],
            ],
        ]);
    }

    /**
     * The core "work the case" action — per-service-order status,
     * sub_status, the documents-required count (previously set by
     * admin at a single engagement-wide level; now scoped per order —
     * see the comment on this in EngagementController::update()), and
     * a free-text note on that specific filing.
     */
    public function updateServiceOrder(Request $request, Engagement $engagement, ServiceOrder $serviceOrder): RedirectResponse
    {
        $advisor = $this->authorizeInvolvement($request, $engagement);

        abort_unless((int) $serviceOrder->engagement_id === (int) $engagement->id, 404);

        // The owner works every filing; anyone else only the ones given to them.
        abort_unless(
            AdvisorCases::owns($engagement, $advisor) || AdvisorCases::orderIsMine($serviceOrder, $advisor),
            403
        );

        $this->applyOrderUpdate($request, $serviceOrder);

        return back()->with('status', 'Case updated.');
    }

    /** Same update, for a standalone order. */
    public function updateOrder(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $advisor = $this->advisor($request);

        abort_unless(AdvisorCases::orderIsMine($serviceOrder, $advisor), 403);

        $this->applyOrderUpdate($request, $serviceOrder);

        return back()->with('status', 'Case updated.');
    }

    /**
     * Shortcut for "everything's done" — bulk-completes every open
     * service order under this case in one action, mirroring
     * EngagementController::update()'s bulk-status-apply (individual
     * save() calls, not a mass query update, so ServiceOrder::booted()'s
     * completed-transition hook — which generates compliance obligations —
     * still fires for each one).
     *
     * The owner completes the whole case; an advisor who only holds some
     * of its filings completes just those.
     *
     * Guarded by completionBlocker(): nothing is completed while any of the
     * filings is unpaid (all-or-nothing, so a case is never left half
     * resolved), and pending/rejected documents need an explicit
     * acknowledge_documents flag.
     */
    public function resolve(Request $request, Engagement $engagement): RedirectResponse
    {
        $advisor = $this->authorizeInvolvement($request, $engagement);
        $owner = AdvisorCases::owns($engagement, $advisor);

        // Cancelled filings are never touched, and already-completed ones
        // need no change, so neither takes part in the checks below.
        $toComplete = $engagement->serviceOrders()
            ->whereNotIn('status', ['cancelled', 'completed'])
            ->when(! $owner, fn ($q) => $q->where('advisor_id', $advisor->id))
            ->with('documents')
            ->get();

        $blocked = $this->completionBlocker($request, $toComplete, $owner ? $engagement : null);

        if ($blocked) {
            return back()->with('error', $blocked);
        }

        $toComplete->each(fn (ServiceOrder $order) => $order->update(['status' => 'completed']));

        if ($owner && ! $engagement->completed_at) {
            $engagement->update(['completed_at' => now()]);
        }

        return back()->with('status', $owner ? 'Case marked resolved.' : 'Your filings were marked completed.');
    }

    public function resolveOrder(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $advisor = $this->advisor($request);

        abort_unless(AdvisorCases::orderIsMine($serviceOrder, $advisor), 403);

        if ($serviceOrder->status === 'cancelled') {
            return back()->with('error', 'This order was cancelled, so it can\'t be marked completed.');
        }

        if ($serviceOrder->status !== 'completed') {
            $serviceOrder->loadMissing('documents');

            $blocked = $this->completionBlocker($request, collect([$serviceOrder]), null);

            if ($blocked) {
                return back()->with('error', $blocked);
            }

            $serviceOrder->update(['status' => 'completed']);
        }

        return back()->with('status', 'Case marked resolved.');
    }

    public function addNote(Request $request, Engagement $engagement): RedirectResponse
    {
        // The shared case log is the owner's (and admin's); an advisor who
        // only holds some filings doesn't write to it.
        $advisor = $this->authorizeOwnership($request, $engagement);

        $validated = $request->validate([
            'content' => ['required', 'string', 'max:5000'],
        ]);

        CaseNote::create([
            'engagement_id' => $engagement->id,
            'created_by' => $advisor->id,
            'content' => $validated['content'],
        ]);

        return back()->with('status', 'Note added.');
    }

    /**
     * Reviewing client-submitted documents is core to resolving a
     * case, so — unlike the company-wide document depository at
     * /admin/documents (staff/admin only) — this gives the advisor the
     * same approve/reject action, but strictly scoped to documents
     * belonging to one of THEIR OWN cases. Reuses App\Models\Document
     * directly rather than a parallel model, same as admin's
     * DocumentController.
     */
    public function approveDocument(Request $request, Document $document): RedirectResponse
    {
        $advisor = $this->authorizeDocumentOwnership($request, $document);

        $document->update([
            'status' => 'approved',
            'rejection_reason' => null,
            'reviewed_by' => $advisor->id,
            'reviewed_at' => now(),
        ]);

        return back()->with('status', 'Document approved.');
    }

    public function rejectDocument(Request $request, Document $document): RedirectResponse
    {
        $advisor = $this->authorizeDocumentOwnership($request, $document);

        $validated = $request->validate([
            'rejection_reason' => ['required', 'string', 'max:500'],
        ]);

        $document->update([
            'status' => 'rejected',
            'rejection_reason' => $validated['rejection_reason'],
            'reviewed_by' => $advisor->id,
            'reviewed_at' => now(),
        ]);

        return back()->with('status', 'Document rejected.');
    }

    /**
     * Puts an approved or rejected document back in the review queue — for
     * a mis-click, or a document that needs a second look. Clears the earlier
     * decision; the client isn't messaged (they only hear about decisions).
     */
    public function reopenDocument(Request $request, Document $document): RedirectResponse
    {
        $this->authorizeDocumentOwnership($request, $document);

        if ($document->status === 'pending') {
            return back()->with('error', 'This document is already waiting for review.');
        }

        $document->update([
            'status' => 'pending',
            'rejection_reason' => null,
            'reviewed_by' => null,
            'reviewed_at' => null,
        ]);

        return back()->with('status', 'Document reopened for review.');
    }

    /**
     * Approves every client-uploaded document still waiting for review on
     * this case, within what the advisor may review (the owner: the whole
     * case incl. case-level documents; a partial advisor: their own filings).
     * Staff-provided documents are skipped — there's nothing to review.
     * Saved one by one so the client notification and audit trail fire per
     * document.
     */
    public function approvePending(Request $request, Engagement $engagement): RedirectResponse
    {
        $advisor = $this->authorizeInvolvement($request, $engagement);
        $orderIds = AdvisorCases::visibleOrders($engagement, $advisor)->pluck('id');
        $owner = AdvisorCases::owns($engagement, $advisor);

        $documents = $this->pendingClientDocuments()
            ->where(function ($q) use ($orderIds, $engagement, $owner) {
                $q->where(fn ($w) => $w->where('documentable_type', ServiceOrder::class)->whereIn('documentable_id', $orderIds));

                if ($owner) {
                    $q->orWhere(fn ($w) => $w->where('documentable_type', Engagement::class)->where('documentable_id', $engagement->id));
                }
            })
            ->get();

        return $this->approveMany($documents, $advisor);
    }

    public function approvePendingOrder(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $advisor = $this->advisor($request);

        abort_unless(AdvisorCases::orderIsMine($serviceOrder, $advisor), 403);

        $documents = $this->pendingClientDocuments()
            ->where('documentable_type', ServiceOrder::class)
            ->where('documentable_id', $serviceOrder->id)
            ->get();

        return $this->approveMany($documents, $advisor);
    }

    /**
     * "Please send us X": asks the client for one more document on a
     * filing, or (case owner only) on the case as a whole. The client is
     * notified and sees it on their order page; their next upload against it
     * marks it fulfilled (Client\DocumentController::store).
     */
    public function requestDocument(Request $request, Engagement $engagement): RedirectResponse
    {
        $advisor = $this->authorizeInvolvement($request, $engagement);

        $validated = $request->validate([
            'label' => ['required', 'string', 'max:160'],
            'note' => ['nullable', 'string', 'max:1000'],
            'service_order_id' => ['nullable', 'integer'],
        ]);

        if (! empty($validated['service_order_id'])) {
            $target = AdvisorCases::visibleOrders($engagement, $advisor)->firstWhere('id', (int) $validated['service_order_id']);
            abort_unless($target, 403);
        } else {
            abort_unless(AdvisorCases::owns($engagement, $advisor), 403);
            $target = $engagement;
        }

        return $this->createDocumentRequest($request, $target, $validated);
    }

    public function requestDocumentForOrder(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $advisor = $this->advisor($request);

        abort_unless(AdvisorCases::orderIsMine($serviceOrder, $advisor), 403);

        $validated = $request->validate([
            'label' => ['required', 'string', 'max:160'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        return $this->createDocumentRequest($request, $serviceOrder, $validated);
    }

    /** Withdraws an open request (asked by mistake, or no longer needed). */
    public function cancelDocumentRequest(Request $request, DocumentRequest $documentRequest): RedirectResponse
    {
        $advisor = $this->advisor($request);
        $documentable = $documentRequest->documentable;

        abort_unless($this->advisorHolds($documentable, $advisor), 403);

        [$flash, $message] = DocumentRequests::cancel($documentRequest);

        return back()->with($flash, $message);
    }

    public function previewDocument(Request $request, Document $document)
    {
        $this->authorizeDocumentOwnership($request, $document);

        return Storage::disk('local')->response(
            $document->file_path,
            $document->original_filename,
            ['Content-Type' => $document->mime_type]
        );
    }

    /**
     * Reply to a thread the client started on a filing's answers or documents.
     * Same rule as the admin side: replies only, never a new thread — an
     * advisor who wants something from the client asks for a document or posts
     * in the case discussion. Allowed on a filing that's theirs, or any filing
     * of a case they own.
     */
    public function commentOnOrder(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $advisor = $this->advisor($request);

        abort_unless($this->advisorHolds($serviceOrder, $advisor), 403);

        $serviceOrder->load(['service.serviceType', 'documents', 'client.user']);

        return $this->replyToClient($request, $serviceOrder);
    }

    /** Same, for the threads on the case's own answers / case-level documents (owner only). */
    public function commentOnCase(Request $request, Engagement $engagement): RedirectResponse
    {
        $this->authorizeOwnership($request, $engagement);

        $engagement->load(['package', 'documents', 'serviceOrders.service', 'serviceOrders.documents', 'client.user']);

        return $this->replyToClient($request, $engagement);
    }

    private function replyToClient(Request $request, ServiceOrder|Engagement $order): RedirectResponse
    {
        $validated = $request->validate([
            'target_type' => ['required', Rule::in(OrderComment::TARGET_TYPES)],
            'target_key' => ['required', 'string', 'max:191'],
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $targets = OrderComments::targets($order);
        $targetKey = $validated['target_type'] . ':' . $validated['target_key'];
        abort_unless(isset($targets[$targetKey]), 422, 'That item is not part of this order.');

        $hasThread = $order->comments()
            ->where('target_type', $validated['target_type'])
            ->where('target_key', $validated['target_key'])
            ->exists();
        abort_unless($hasThread, 422, 'Replies can only be added to a thread the client started.');

        $comment = $order->comments()->create([
            'user_id' => $request->user()->id,
            'target_type' => $validated['target_type'],
            'target_key' => $validated['target_key'],
            'body' => $validated['body'],
        ]);

        $order->client?->user?->notify(
            new OrderCommentNotification($comment, 'client', $targets[$targetKey]),
        );

        return back()->with('status', 'Reply posted.');
    }

    private function advisor(Request $request): Advisor
    {
        $advisor = $request->user()->advisor;

        abort_if(! $advisor, 403, 'No advisor profile is linked to this account.');

        return $advisor;
    }

    /**
     * Confirms the current user is an advisor and OWNS this exact
     * engagement — never trust the {engagement} route param alone.
     * Returns the advisor for callers that need it.
     */
    private function authorizeOwnership(Request $request, Engagement $engagement): Advisor
    {
        $advisor = $this->advisor($request);

        abort_unless(AdvisorCases::owns($engagement, $advisor), 403);

        return $advisor;
    }

    /**
     * Owner, or an advisor who holds at least one filing of this
     * engagement. Used wherever a filing-level advisor may act.
     */
    private function authorizeInvolvement(Request $request, Engagement $engagement): Advisor
    {
        $advisor = $this->advisor($request);

        $engagement->loadMissing('serviceOrders');

        abort_unless(AdvisorCases::isInvolved($engagement, $advisor), 403);

        return $advisor;
    }

    /**
     * Same idea as authorizeOwnership(), for a Document — walks up to
     * its documentable (an Engagement or a ServiceOrder) and checks
     * THAT belongs to this advisor. A document with no documentable,
     * or one attached to something this advisor doesn't hold, is
     * denied outright.
     */
    private function authorizeDocumentOwnership(Request $request, Document $document): Advisor
    {
        $advisor = $this->advisor($request);

        abort_unless($this->advisorHolds($document->documentable, $advisor), 403);

        return $advisor;
    }

    /**
     * Whether $advisor works whatever a document / request hangs off: an
     * Engagement they own, or a ServiceOrder that's theirs (or sits in a case
     * they own). Null / anything else is denied.
     */
    private function advisorHolds(mixed $documentable, Advisor $advisor): bool
    {
        if ($documentable instanceof ServiceOrder) {
            return AdvisorCases::orderIsMine($documentable, $advisor)
                || ($documentable->engagement && AdvisorCases::owns($documentable->engagement, $advisor));
        }

        if ($documentable instanceof Engagement) {
            return AdvisorCases::owns($documentable, $advisor);
        }

        return false;
    }

    private function applyOrderUpdate(Request $request, ServiceOrder $serviceOrder): void
    {
        $validated = $request->validate([
            'status' => ['sometimes', Rule::in(self::ADVISOR_SETTABLE_STATUSES)],
            'sub_status' => ['sometimes', 'nullable', 'string', 'max:255'],
            'documents_required' => ['sometimes', 'integer', 'min:0'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]);

        $this->guardStatusChange($serviceOrder, $validated['status'] ?? null);

        $details = $serviceOrder->details ?? [];

        if (array_key_exists('sub_status', $validated)) {
            $details['sub_status'] = $validated['sub_status'];
        }
        if (array_key_exists('documents_required', $validated)) {
            $details['documents_required'] = $validated['documents_required'];
        }

        $serviceOrder->update([
            'status' => $validated['status'] ?? $serviceOrder->status,
            'notes' => array_key_exists('notes', $validated) ? $validated['notes'] : $serviceOrder->notes,
            'details' => $details,
        ]);
    }

    /**
     * An advisor may only move a filing between in_progress and completed,
     * and only once it's paid:
     *   - unpaid filings flip to in_progress by themselves when the client
     *     pays (Payment::markSuccessful), so an advisor never does it by
     *     hand — doing so used to let work start (and, via "completed",
     *     compliance obligations get generated) without payment;
     *   - cancelled is an admin decision, so an advisor can't undo it by
     *     saving the form either.
     * A save that leaves the status as it is (notes, sub-status, documents
     * required) is always fine.
     */
    private function guardStatusChange(ServiceOrder $serviceOrder, ?string $newStatus): void
    {
        if ($newStatus === null || $newStatus === $serviceOrder->status) {
            return;
        }

        if ($serviceOrder->status === 'cancelled') {
            throw ValidationException::withMessages([
                'status' => 'This order was cancelled, so its status can only be changed by admin.',
            ]);
        }

        if (! $serviceOrder->paid) {
            throw ValidationException::withMessages([
                'status' => 'This filing is unpaid, so its status can\'t be changed yet. It moves to In progress once the client pays.',
            ]);
        }
    }

    /**
     * Why a "mark completed" over $orders must not go ahead, or null if it
     * may. $orders are the filings about to be completed; $caseLevel is the
     * engagement whose case-level documents also count (owner only).
     *
     *   - Any unpaid filing blocks outright — there's no override, the same
     *     rule guardStatusChange() applies one filing at a time.
     *   - Documents still pending review, or rejected, block unless the
     *     advisor ticked the confirmation (acknowledge_documents), which the
     *     case page sends after showing the warning.
     *
     * @param Collection<int, ServiceOrder> $orders documents must be loaded
     */
    private function completionBlocker(Request $request, Collection $orders, ?Engagement $caseLevel): ?string
    {
        $unpaid = $orders->reject(fn (ServiceOrder $o) => $o->paid);

        if ($unpaid->isNotEmpty()) {
            return sprintf(
                'Can\'t mark this as completed yet — %s: %s. Work can only be completed once the client has paid.',
                $unpaid->count() === 1 ? 'this filing hasn\'t been paid for' : 'these filings haven\'t been paid for',
                $unpaid->pluck('reference')->implode(', ')
            );
        }

        $documents = $orders->flatMap(fn (ServiceOrder $o) => $o->documents);

        if ($caseLevel) {
            $documents = $documents->concat($caseLevel->documents);
        }

        $unreviewed = $documents
            ->unique('id')
            ->filter(fn (Document $d) => in_array($d->status, ['pending', 'rejected'], true))
            ->count();

        if ($unreviewed > 0 && ! $request->boolean('acknowledge_documents')) {
            return sprintf(
                '%d document%s still pending review or rejected. Review %s first, or confirm that you want to complete anyway.',
                $unreviewed,
                $unreviewed === 1 ? ' is' : 's are',
                $unreviewed === 1 ? 'it' : 'them'
            );
        }

        return null;
    }

    private function pendingClientDocuments()
    {
        return Document::query()
            ->where('status', 'pending')
            ->whereNull('uploaded_by')
            ->whereNull('uploaded_by_user_id');
    }

    private function approveMany(Collection $documents, Advisor $advisor): RedirectResponse
    {
        $documents->each(fn (Document $d) => $d->update([
            'status' => 'approved',
            'rejection_reason' => null,
            'reviewed_by' => $advisor->id,
            'reviewed_at' => now(),
        ]));

        $count = $documents->count();

        return back()->with('status', $count === 0
            ? 'No documents are waiting for review.'
            : sprintf('%d document%s approved.', $count, $count === 1 ? '' : 's'));
    }

    private function createDocumentRequest(Request $request, Engagement|ServiceOrder $target, array $validated): RedirectResponse
    {
        [$flash, $message] = DocumentRequests::create($request->user(), $target, $validated, byAdvisor: true);

        return back()->with($flash, $message);
    }

    private function requestsPayload($requests): array
    {
        return DocumentRequests::payloads($requests ?? [], fn (DocumentRequest $r) => url("/admin/my-cases/document-requests/{$r->id}"));
    }

    private function orderPayload(ServiceOrder $o, string $updateUrl, int $viewerId): array
    {
        return [
            'id' => $o->id,
            'reference' => $o->reference,
            'service_name' => $o->service?->name,
            'status' => $o->status,
            'sub_status' => $o->sub_status,
            'paid' => $o->paid,
            'refunded' => (bool) $o->refunded,
            'notes' => $o->notes,
            // What the client answered when ordering THIS filing (cart and
            // single-service orders keep their answers on the order itself,
            // details.answers — not on the engagement), as the same
            // question -> response rows the admin order page shows.
            'intake' => $this->orderIntake($o),
            // The threads the client started on this filing's answers and
            // documents, and where the advisor posts a reply.
            'comment_threads' => OrderComments::threadsForAdmin($o, $viewerId),
            'comment_url' => route('admin.advisor.cases.orders.comments.store', $o->id),
            'documents_required' => $o->details['documents_required'] ?? 0,
            'documents' => $o->documents->map(fn (Document $d) => $this->documentPayload($d))->values(),
            'requests' => $this->requestsPayload($o->relationLoaded('documentRequests') ? $o->documentRequests : []),
            'update_url' => $updateUrl,
        ];
    }

    private function documentPayload(Document $document): array
    {
        return [
            'id' => $document->id,
            'type' => $document->type,
            'original_filename' => $document->original_filename,
            'status' => $document->status,
            'rejection_reason' => $document->rejection_reason,
            'source' => $document->source,
            'created_at' => $document->created_at,
        ];
    }

    /**
     * Case-level "Client Response": every question the client was asked,
     * unanswered ones included, as {key, label, value} rows — the same shape
     * and the same pairing the admin pages use (IntakeAnswers::resolve). The
     * proposed name/domain have their own card on the page, so they aren't
     * repeated here.
     *
     * @param array<int, array<string, mixed>> $questions
     * @param array<string, mixed> $answers
     * @return array<int, array{key: string, label: string, value: ?string}>
     */
    private function pairIntake(array $questions, array $answers): array
    {
        return collect(IntakeAnswers::resolve($questions, $answers))
            ->reject(fn (array $row) => in_array($row['key'], ['proposed_name', 'proposed_domain'], true))
            ->values()
            ->all();
    }

    /**
     * One filing's answers, same rows the admin service-order page shows
     * (including the proposed name / domain the wizard captured, which sit in
     * the same answers blob).
     *
     * @return array<int, array{key: string, label: string, value: ?string}>
     */
    private function orderIntake(ServiceOrder $o): array
    {
        return IntakeAnswers::resolve($o->service?->intake_questions ?? [], $o->details['answers'] ?? null);
    }
}