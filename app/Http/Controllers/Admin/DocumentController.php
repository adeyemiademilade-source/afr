<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Concerns\GuardsVendorMutations;
use App\Models\Client;
use App\Models\Document;
use App\Models\Engagement;
use App\Models\ServiceOrder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Admin's document depository — every document across every order type
 * (Engagement business-registrations and ServiceOrders of every kind),
 * with each row showing the underlying order's own process status, not
 * just the document's own approval status. Document.documentable is
 * polymorphic (see the service-order unification design doc); this
 * controller is the first admin surface rebuilt against that directly
 * rather than the old engagement-only relation.
 */
class DocumentController extends Controller
{
    use \App\Http\Controllers\Concerns\ServesStoredFiles;

    use GuardsVendorMutations;

    public function index(Request $request): Response
    {
        $this->denyVendor();

        $documents = Document::query()
            ->with(['client:id,name', 'documentable'])
            ->when($request->string('status')->toString(), fn ($q, $status) =>
                $q->where('status', $status)
            )
            // Optional filter by order type — 'engagement' or
            // 'service-order', same alias the whitelist uses, so the URL
            // stays consistent with how Client\DocumentController and
            // Payment already express this.
            ->when($request->string('documentable_type')->toString(), function ($q, $alias) {
                if (array_key_exists($alias, Document::DOCUMENTABLE_TYPES)) {
                    $q->where('documentable_type', Document::DOCUMENTABLE_TYPES[$alias]);
                }
            })
            ->latest()
            ->paginate(20)
            ->withQueryString();

        $documents->getCollection()->transform(function (Document $document) {
            $document->order_summary = $this->orderSummary($document);
            return $document;
        });

        \App\Support\Attention::flag($documents);

        return Inertia::render('admin/documents/Index', [
            'documents' => $documents,
            'filters' => $request->only(['status', 'documentable_type']),
            // Previously missing from this payload entirely — the
            // upload modal's client/order selects had nothing to
            // populate from. Kept lightweight (id/reference/client_id
            // only) since that's all the picker needs.
            'clients' => Client::orderBy('name')->get(['id', 'name']),
            'engagements' => Engagement::orderBy('reference')->get(['id', 'reference', 'client_id']),
            'serviceOrders' => ServiceOrder::orderBy('reference')->get(['id', 'reference', 'client_id']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->denyVendor();

        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'documentable_type' => ['required', 'string', 'in:' . implode(',', array_keys(Document::DOCUMENTABLE_TYPES))],
            'documentable_id' => ['required', 'integer'],
            'type' => ['required', 'string', 'max:255'],
            'file' => ['required', 'file', 'max:10240', 'mimes:pdf,doc,docx,jpg,jpeg,png'], // 10 MB
        ]);

        $modelClass = Document::DOCUMENTABLE_TYPES[$validated['documentable_type']];
        $documentable = $modelClass::findOrFail($validated['documentable_id']);

        // Guards against an admin attaching a document to an
        // order that belongs to a different client than the one
        // selected in the form.
        abort_unless($documentable->client_id === (int) $validated['client_id'], 422, 'That order does not belong to the selected client.');

        $path = $request->file('file')->store('documents', 'local');

        Document::create([
            'client_id' => $validated['client_id'],
            'documentable_type' => get_class($documentable),
            'documentable_id' => $documentable->id,
            'type' => $validated['type'],
            'file_path' => $path,
            'original_filename' => $request->file('file')->getClientOriginalName(),
            'mime_type' => $request->file('file')->getMimeType(),
            'size_bytes' => $request->file('file')->getSize(),
            'status' => 'pending',
            'uploaded_by' => $this->currentAdvisorId(),
            // Set for every staff upload, including an admin with no
            // advisor record — see Document::source().
            'uploaded_by_user_id' => Auth::id(),
        ]);

        return back()->with('status', 'Document uploaded.');
    }

    public function preview(Document $document)
    {
        // Document itself is never the assignable — JobAssignment links
        // to the Engagement/ServiceOrder it belongs to. Check ownership
        // against that underlying record; a document with no
        // documentable (shouldn't normally happen) is denied outright
        // for a vendor rather than defaulting to allowed.
        if ($this->isVendor()) {
            $documentable = $document->documentable;
            abort_if(! $documentable, 403);
            $this->assertVendorOwnsRecord($documentable);
        }

        return $this->serveStoredFile($document->file_path, $document->original_filename, $document->mime_type);
    }

    public function approve(Document $document): RedirectResponse
    {
        $this->denyVendor();

        $document->update([
            'status' => 'approved',
            'rejection_reason' => null,
            'reviewed_by' => $this->currentAdvisorId(),
            'reviewed_at' => now(),
        ]);

        $this->adjustEngagementCounter($document, +1);

        return back()->with('status', 'Document approved.');
    }

    public function reject(Request $request, Document $document): RedirectResponse
    {
        $this->denyVendor();

        $validated = $request->validate([
            'rejection_reason' => ['required', 'string', 'max:500'],
        ]);

        $wasApproved = $document->status === 'approved';

        $document->update([
            'status' => 'rejected',
            'rejection_reason' => $validated['rejection_reason'],
            'reviewed_by' => $this->currentAdvisorId(),
            'reviewed_at' => now(),
        ]);

        if ($wasApproved) {
            $this->adjustEngagementCounter($document, -1);
        }

        return back()->with('status', 'Document rejected.');
    }

    public function destroy(Document $document): RedirectResponse
    {
        $this->denyVendor();

        if ($document->status === 'approved') {
            $this->adjustEngagementCounter($document, -1);
        }

        $document->delete();

        return back()->with('status', 'Document removed.');
    }

    /**
     * documents_uploaded only exists as a column on Engagement —
     * ServiceOrder has no equivalent counter. The old controller called
     * ->increment()/->decrement() unconditionally, which would throw
     * once a document's documentable could be a ServiceOrder instead.
     * This only touches the counter when it actually applies.
     */
    private function adjustEngagementCounter(Document $document, int $delta): void
    {
        $documentable = $document->documentable;

        if ($documentable instanceof Engagement) {
            $documentable->increment('documents_uploaded', $delta);
        }
    }

    /**
     * The depository view's whole point: show what order a document
     * belongs to and that order's own process status, not just the
     * document's approval status. ServiceOrder's richer workflow state
     * (in_review, expiring_soon, onboarding, etc.) lives at
     * details.sub_status, not the coarse top-level column — read that
     * where it's set, same convention every admin order page already
     * follows.
     */
    private function orderSummary(Document $document): ?array
    {
        $documentable = $document->documentable;

        if (! $documentable) {
            return null;
        }

        if ($documentable instanceof ServiceOrder) {
            return [
                'type' => 'service-order',
                'type_label' => 'Service Order',
                'reference' => $documentable->reference,
                'status' => $documentable->details['sub_status'] ?? $documentable->status,
            ];
        }

        if ($documentable instanceof Engagement) {
            return [
                'type' => 'engagement',
                'type_label' => 'Business Registration',
                'reference' => $documentable->reference,
                'status' => $documentable->status,
            ];
        }

        return null;
    }

    /**
     * Resolves the Advisor record for the currently authenticated staff
     * user. Assumes a one-to-one users -> advisors relationship (see
     * Advisor::user()); adjust if the real auth guard/relationship differs.
     */
    private function currentAdvisorId(): ?int
    {
        return \App\Models\Advisor::where('user_id', Auth::id())->value('id');
    }
}