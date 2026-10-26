<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Concerns\GuardsVendorMutations;
use App\Models\Advisor;
use App\Models\Client;
use App\Models\Engagement;
use App\Models\JobAssignment;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Models\Vendor;
use App\Support\CaseActivityFeed;
use App\Support\CaseDiscussion;
use App\Support\DocumentRequests;
use App\Support\IntakeAnswers;
use App\Support\OrderComments;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ServiceOrderController extends Controller
{
    use GuardsVendorMutations;

    public function index(Request $request): Response
    {
        // Whole-book listing across every client — see
        // VendorJobController for the vendor's own scoped equivalent.
        $this->denyVendor();

        $orders = ServiceOrder::query()
            ->with(['client:id,name', 'advisor.user:id,name', 'service:id,name,price'])
            ->when($request->string('status')->toString(), fn ($q, $status) =>
                $q->where('status', $status)
            )
            ->latest()
            ->paginate(20)
            ->withQueryString();

        $assignments = JobAssignment::where('assignable_type', ServiceOrder::class)
            ->whereIn('assignable_id', $orders->pluck('id'))
            ->with('vendor:id,name')
            ->latest()
            ->get()
            ->unique('assignable_id')
            ->keyBy('assignable_id');

        $orders->getCollection()->transform(function ($order) use ($assignments) {
            $order->vendor_assignment = $assignments->get($order->id);
            return $order;
        });

        \App\Support\Attention::flag($orders);

        return Inertia::render('admin/service-orders/Index', [
            'orders' => $orders,
            'filters' => $request->only(['status']),
            'clients' => Client::orderBy('name')->get(['id', 'name']),
            'engagements' => Engagement::orderBy('reference')->get(['id', 'reference', 'client_id']),
            'services' => Service::where('is_active', true)->orderBy('name')->get(['id', 'name', 'price']),
            'vendors' => Vendor::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'advisors' => $this->advisorOptions(),
        ]);
    }

    /**
     * A single order's full detail, plus the same vendor/advisor option
     * lists the index modals use, so the show page can offer the same
     * assignment actions without a round trip back to the index.
     */
    public function show(Request $request, ServiceOrder $serviceOrder): Response
    {
        $this->assertVendorOwnsRecord($serviceOrder);

        $serviceOrder->load([
            'client:id,name',
            'advisor.user:id,name',
            'service',
            'engagement:id,reference',
            'payments',
            // Documents attached at wizard submission (required slots +
            // client-added extras) or afterward via the order's own
            // upload flow — 'documents' is the polymorphic morphMany
            // added to ServiceOrder this session (see the service-order
            // unification design doc). uploader is loaded so the page can
            // tell staff-provided documents apart from the client's own —
            // Document::source(), same distinction the client portal uses.
            'documents.uploader.user:id,name',
        ]);

        $serviceOrder->vendor_assignment = JobAssignment::where('assignable_type', ServiceOrder::class)
            ->where('assignable_id', $serviceOrder->id)
            ->with('vendor:id,name')
            ->latest()
            ->first();

        // What the client actually answered when ordering, labelled with
        // the question text — was previously invisible to admin, who
        // could only see the order's status/notes, never why the client
        // needed it. Same pairing helper the client portal's own view
        // page uses, so the two stay in sync if the service's intake
        // schema changes.
        $intake = IntakeAnswers::resolve(
            $serviceOrder->service?->intake_questions ?? [],
            $serviceOrder->details['answers'] ?? null,
        );

        return Inertia::render('admin/service-orders/Show', [
            'order' => $serviceOrder,
            'intake' => $intake,
            // Threads the client started on this order's documents and
            // answers, for staff to read and reply to.
            'comment_threads' => OrderComments::threadsForAdmin($serviceOrder, $request->user()->id),
            // Internal audit trail: admin/staff only — vendors reach this
            // page too and must not see who did what inside the team.
            'activity' => in_array($request->user()->role, ['admin', 'staff'], true)
                ? CaseActivityFeed::forOrder($serviceOrder)
                : [],
            // Internal discussion about this order: admin/staff only.
            'can_discuss' => in_array($request->user()->role, ['admin', 'staff'], true),
            'discussion' => in_array($request->user()->role, ['admin', 'staff'], true)
                ? CaseDiscussion::forOrder($serviceOrder, $request->user()->id)
                : [],
            // Documents asked of the client for this order and still unanswered.
            'can_request_documents' => in_array($request->user()->role, ['admin', 'staff'], true),
            'document_requests' => in_array($request->user()->role, ['admin', 'staff'], true)
                ? DocumentRequests::payloads(
                    $serviceOrder->documentRequests()->open()->latest()->get(),
                    fn ($r) => url("/admin/service-orders/{$serviceOrder->id}/document-requests/{$r->id}")
                )
                : [],
            'vendors' => Vendor::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'advisors' => $this->advisorOptions(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->denyVendor();

        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'engagement_id' => ['nullable', 'exists:engagements,id'],
            'advisor_id' => ['nullable', 'exists:advisors,id'],
            'service_id' => ['required', 'exists:services,id'],
            'notes' => ['nullable', 'string'],
        ]);

        // Handing an order to an advisor on creation: same rule as update().
        // An order inside a case doesn't add a case to their load; a
        // standalone one does.
        $this->guardAdvisorAssignment($validated['advisor_id'] ?? null, empty($validated['engagement_id']));

        $service = Service::findOrFail($validated['service_id']);

        ServiceOrder::create([
            ...$validated,
            'status' => 'pending_payment',
            'amount' => $service->price,
            'paid' => false,
        ]);

        return back()->with('status', 'Service order created.');
    }

    public function update(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $this->assertVendorOwnsRecord($serviceOrder);

        $validated = $request->validate([
            'status' => ['sometimes', 'in:pending_payment,in_progress,completed,cancelled'],
            'advisor_id' => ['sometimes', 'nullable', 'exists:advisors,id'],
            'notes' => ['sometimes', 'nullable', 'string'],
            // Set once an order placed against a variable-price service
            // (amount was null at creation — see store()) has been
            // assessed and quoted. Once set it can still be adjusted, but
            // this endpoint never nulls it back out.
            'amount' => ['sometimes', 'numeric', 'min:0'],
        ]);

        $validated = $this->stripVendorRestrictedFields($validated, ['amount', 'advisor_id']);

        // Only a real hand-over is checked: re-saving the same advisor, or
        // clearing the field, never is. Capacity only matters for an open
        // standalone order — a closed one, or one inside a case, adds
        // nothing to the advisor's caseload.
        if (! empty($validated['advisor_id']) && (int) $validated['advisor_id'] !== (int) $serviceOrder->advisor_id) {
            $this->guardAdvisorAssignment(
                $validated['advisor_id'],
                $serviceOrder->engagement_id === null
                    && ! in_array($validated['status'] ?? $serviceOrder->status, ['completed', 'cancelled'], true)
            );
        }

        $serviceOrder->update($validated);

        return back()->with('status', 'Service order updated.');
    }

    public function destroy(ServiceOrder $serviceOrder): RedirectResponse
    {
        $this->denyVendor();

        $serviceOrder->delete();

        return back()->with('status', 'Service order removed.');
    }

    /**
     * Verified-advisor + capacity check for an order assignment (see
     * Advisor::assignmentBlocker()). Throws a validation error on
     * advisor_id so the form shows it next to the select.
     */
    private function guardAdvisorAssignment(?int $advisorId, bool $addsToCaseload): void
    {
        if (! $advisorId) {
            return;
        }

        $blocker = Advisor::findOrFail($advisorId)->assignmentBlocker($addsToCaseload);

        if ($blocker) {
            throw ValidationException::withMessages(['advisor_id' => $blocker]);
        }
    }

    /**
     * Flattened { id, name } list for the advisor selects — the index
     * and show pages bind directly to advisor_id, so there's no need to
     * push the nested advisor->user relation into every prop.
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