<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\Engagement;
use App\Models\JobAssignment;
use App\Models\JobAssignmentFile;
use App\Models\JobAssignmentReport;
use App\Models\ServiceOrder;
use App\Models\Vendor;
use App\Models\VendorPayment;
use App\Support\VendorDeliverables;
use App\Support\VendorJobs;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Vendor's own view of jobs assigned to them: the work queue (index),
 * a single job's detail page (show) with the client's intake
 * request/requirements, and the ability to record progress, upload
 * deliverable files, write reports, and submit a price quote.
 *
 * Every method scopes to $request->user()->vendor via authorizeOwnership()
 * — a vendor can only ever see/touch their own assignments, never
 * another vendor's, and never the underlying Engagement/ServiceOrder
 * admin tooling itself (see GuardsVendorMutations on those controllers).
 *
 * Routes live in routes/admin.php, inside the existing admin.php group,
 * all under role:vendor:
 *   GET    my-jobs
 *   GET    my-jobs/{jobAssignment}
 *   PATCH  my-jobs/{jobAssignment}/progress
 *   POST   my-jobs/{jobAssignment}/files
 *   GET    my-jobs/{jobAssignment}/files/{file}
 *   POST   my-jobs/{jobAssignment}/reports
 *   PATCH  my-jobs/{jobAssignment}/quote
 *   GET    my-jobs/{jobAssignment}/client-documents/{document}
 */
class VendorJobController extends Controller
{
    use \App\Http\Controllers\Concerns\ServesStoredFiles;

    public function index(Request $request): Response
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor, 403, 'No vendor profile is linked to this account.');

        // Search / filter / sort / paging happen in VendorJobs::listing so
        // the page only ever receives one page of rows (same approach as
        // AdvisorCaseController::index). Rows are explicit arrays — no
        // internal billing/staffing columns reach the browser.
        return Inertia::render(
            'admin/dashboards/vendor-jobs',
            VendorJobs::listing($vendor, $request->only(['q', 'status', 'sort', 'page']))
        );
    }

    public function show(Request $request, JobAssignment $jobAssignment): Response
    {
        $vendor = $this->authorizeOwnership($request, $jobAssignment);

        $jobAssignment->load([
            'files' => fn ($q) => $q->latest(),
            'reports' => fn ($q) => $q->latest(),
            'payments' => fn ($q) => $q->latest('paid_at'),
        ]);

        return Inertia::render('admin/dashboards/vendor-job-show', [
            'job' => [
                'id' => $jobAssignment->id,
                'status' => $jobAssignment->status,
                // The scope/timeline being accepted, and the vendor's answer
                // — see respond().
                'acceptance_status' => $jobAssignment->acceptance_status ?: 'accepted',
                'responded_at' => $jobAssignment->responded_at,
                'decline_reason' => $jobAssignment->decline_reason,
                'due_at' => $jobAssignment->due_at?->toDateString(),
                'scope_notes' => $jobAssignment->scope_notes,
                'progress_notes' => $jobAssignment->progress_notes,
                'quoted_amount' => $jobAssignment->quoted_amount,
                'quote_notes' => $jobAssignment->quote_notes,
                'quote_lines' => $jobAssignment->quote_lines ?? [],
                'quote_status' => $jobAssignment->quote_status,
                'quote_review_notes' => $jobAssignment->quote_review_notes,
                'quote_reviewed_at' => $jobAssignment->quote_reviewed_at,
                'quoted_at' => $jobAssignment->quoted_at,
                'created_at' => $jobAssignment->created_at,
                'detail' => $this->assignableDetail($jobAssignment),
                'files' => $jobAssignment->files->map(fn (JobAssignmentFile $f) => [
                    'id' => $f->id,
                    'title' => $f->title,
                    'original_filename' => $f->original_filename,
                    'created_at' => $f->created_at,
                ]),
                'reports' => $jobAssignment->reports->map(fn (JobAssignmentReport $r) => [
                    'id' => $r->id,
                    'content' => $r->content,
                    'created_at' => $r->created_at,
                ]),
                // What admin has paid against this invoice, with the
                // payment certificate/receipt to view and a confirm/
                // dispute action per payment — see
                // Admin\VendorPaymentController. Deliberately no
                // paid_by identity here: who inside the firm pressed
                // the button isn't the vendor's business, only that
                // the payment exists and what it's for.
                'payments' => $jobAssignment->payments->map(fn (VendorPayment $p) => [
                    'id' => $p->id,
                    'reference' => $p->reference,
                    'amount' => $p->amount,
                    'method' => $p->method,
                    'transaction_ref' => $p->transaction_ref,
                    'paid_at' => $p->paid_at,
                    'note' => $p->note,
                    'has_receipt' => (bool) $p->receipt_path,
                    'receipt_original_name' => $p->receipt_original_name,
                    'confirmation_status' => $p->confirmation_status,
                    'confirmation_notes' => $p->confirmation_notes,
                    'confirmed_at' => $p->confirmed_at,
                ]),
                'amount_paid' => (float) $jobAssignment->payments->sum('amount'),
            ],
        ]);
    }

    /**
     * Step 5: "Vendor accepts the assignment — confirms availability and
     * accepts the agreed scope and delivery timeline." A new assignment
     * starts as 'pending'; the vendor accepts or declines it exactly once.
     * Accepting unlocks progress, files, reports and the invoice; declining
     * tells whoever assigned it (JobAssignmentObserver) so it can be given to
     * someone else. A decline needs a reason — admin has to act on it.
     *
     * Route: PATCH my-jobs/{jobAssignment}/respond (role:vendor)
     */
    public function respond(Request $request, JobAssignment $jobAssignment): RedirectResponse
    {
        $this->authorizeOwnership($request, $jobAssignment);

        abort_unless(
            $jobAssignment->acceptance_status === 'pending',
            422,
            'You have already responded to this assignment.'
        );

        $validated = $request->validate([
            'response' => ['required', Rule::in(['accepted', 'declined'])],
            'decline_reason' => ['required_if:response,declined', 'nullable', 'string', 'max:2000'],
        ]);

        $declined = $validated['response'] === 'declined';

        $jobAssignment->update([
            'acceptance_status' => $validated['response'],
            'responded_at' => now(),
            'decline_reason' => $declined ? $validated['decline_reason'] : null,
        ]);

        return back()->with('status', $declined ? 'Assignment declined.' : 'Assignment accepted.');
    }

    /**
     * Work on a job only starts once the vendor has accepted it. Legacy
     * assignments (acceptance_status defaults to 'accepted') are unaffected.
     */
    private function requireAccepted(JobAssignment $jobAssignment): void
    {
        abort_unless(
            ($jobAssignment->acceptance_status ?: 'accepted') === 'accepted',
            422,
            'Accept this assignment before working on it.'
        );
    }

    public function updateProgress(Request $request, JobAssignment $jobAssignment): RedirectResponse
    {
        $this->authorizeOwnership($request, $jobAssignment);
        $this->requireAccepted($jobAssignment);

        $validated = $request->validate([
            'status' => ['required', Rule::in(JobAssignment::STATUSES)],
            'progress_notes' => ['nullable', 'string'],
        ]);

        $jobAssignment->update([
            'status' => $validated['status'],
            'progress_notes' => $validated['progress_notes'] ?? $jobAssignment->progress_notes,
            'completed_at' => $validated['status'] === 'completed' ? now() : null,
        ]);

        return back()->with('status', 'Status updated.');
    }

    /**
     * Vendor's own deliverable upload — reports, photos, signed
     * documents, whatever the job calls for. Deliberately a separate
     * table from Document (the client-KYC review depository): these
     * never enter that approve/reject workflow and vendor has no
     * access to that module at all (see ModuleSeeder/GuardsVendorMutations).
     */
    public function uploadFile(Request $request, JobAssignment $jobAssignment): RedirectResponse
    {
        $this->authorizeOwnership($request, $jobAssignment);
        $this->requireAccepted($jobAssignment);

        $validated = $request->validate([
            'title' => ['nullable', 'string', 'max:255'],
            'file' => ['required', 'file', 'max:20480', 'mimes:pdf,doc,docx,xls,xlsx,jpg,jpeg,png,zip'], // 20 MB
        ]);

        $path = $request->file('file')->store('vendor-deliverables', 'local');

        $upload = JobAssignmentFile::create([
            'job_assignment_id' => $jobAssignment->id,
            'uploaded_by' => $request->user()->id,
            'file_path' => $path,
            'original_filename' => $request->file('file')->getClientOriginalName(),
            'mime_type' => $request->file('file')->getMimeType(),
            'size_bytes' => $request->file('file')->getSize(),
            'title' => $validated['title'] ?? null,
        ]);

        // Also file it on the order itself so the Admin > Documents page, the
        // assigned advisor and the client can see it. The vendor's upload has
        // already succeeded, so a problem here is logged, not shown to them.
        try {
            VendorDeliverables::publish($upload);
        } catch (\Throwable $e) {
            report($e);
        }

        return back()->with('status', 'File uploaded.');
    }

    public function downloadFile(Request $request, JobAssignment $jobAssignment, JobAssignmentFile $file)
    {
        $this->authorizeOwnership($request, $jobAssignment);

        abort_unless($file->job_assignment_id === $jobAssignment->id, 404);

        return $this->serveStoredFile($file->file_path, $file->original_filename, $file->mime_type);
    }

    /**
     * A written report/update on the job — a log, not a single field:
     * a vendor can submit more than one over the life of a job (a
     * progress update, then a final report).
     */
    public function submitReport(Request $request, JobAssignment $jobAssignment): RedirectResponse
    {
        $this->authorizeOwnership($request, $jobAssignment);
        $this->requireAccepted($jobAssignment);

        $validated = $request->validate([
            'content' => ['required', 'string', 'max:10000'],
        ]);

        JobAssignmentReport::create([
            'job_assignment_id' => $jobAssignment->id,
            'uploaded_by' => $request->user()->id,
            'content' => $validated['content'],
        ]);

        return back()->with('status', 'Report submitted.');
    }

    /**
     * Vendor's own invoice for the job — one or more itemized lines
     * (description + price), submitted from an invoice-style form on
     * the job detail page. Kept on the assignment itself, separate
     * from the client-facing amount/paid on the underlying
     * Engagement/ServiceOrder — this is what the vendor is asking to
     * be paid, not what the client owes.
     *
     * The total (quoted_amount) is always computed server-side from
     * the lines — never trust a client-submitted total. Submitting
     * (re-)opens admin review: quote_status resets to 'submitted' and
     * any prior review verdict/notes are cleared, since a changed
     * invoice needs a fresh look. Once admin has approved an invoice
     * (quote_status === 'approved') it's locked — a vendor can't
     * silently edit an approved invoice out from under the
     * disbursement it triggered; see
     * Admin\JobAssignmentController::approveQuote()/returnQuote() for
     * the review side of this workflow.
     */
    public function submitQuote(Request $request, JobAssignment $jobAssignment): RedirectResponse
    {
        $this->authorizeOwnership($request, $jobAssignment);
        $this->requireAccepted($jobAssignment);

        abort_if(
            $jobAssignment->quote_status === 'approved',
            422,
            'This invoice has already been approved and can no longer be edited.'
        );

        $validated = $request->validate([
            'lines' => ['required', 'array', 'min:1'],
            'lines.*.description' => ['required', 'string', 'max:255'],
            'lines.*.price' => ['required', 'numeric', 'min:0'],
            'quote_notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $lines = collect($validated['lines'])
            ->map(fn ($line) => [
                'description' => $line['description'],
                'price' => round((float) $line['price'], 2),
            ])
            ->values()
            ->all();

        $total = collect($lines)->sum('price');

        $jobAssignment->update([
            'quote_lines' => $lines,
            'quoted_amount' => $total,
            'quote_notes' => $validated['quote_notes'] ?? null,
            'quoted_at' => now(),
            'quote_status' => 'submitted',
            'quote_reviewed_by' => null,
            'quote_reviewed_at' => null,
            'quote_review_notes' => null,
        ]);

        return back()->with('status', 'Invoice submitted for review.');
    }

    /**
     * Lets a vendor view a document the CLIENT already uploaded against
     * this exact job (e.g. a reference photo, a signed brief) — never
     * any other document. Deliberately its own route rather than
     * reusing admin.documents.preview: that route sits behind
     * module:documents, which vendor no longer has at all (see
     * ModuleSeeder) — this one only ever needs role:vendor plus the
     * same ownership + same-record checks used everywhere else here.
     */
    public function previewClientDocument(Request $request, JobAssignment $jobAssignment, Document $document)
    {
        $this->authorizeOwnership($request, $jobAssignment);

        abort_unless(
            $document->documentable_type === $jobAssignment->assignable_type
                && $document->documentable_id === $jobAssignment->assignable_id,
            403
        );

        return $this->serveStoredFile($document->file_path, $document->original_filename, $document->mime_type);
    }

    /**
     * Confirms the current user is a vendor and owns this exact job
     * assignment — never trust the {jobAssignment} route param alone.
     * Returns the vendor for callers that need it.
     */
    private function authorizeOwnership(Request $request, JobAssignment $jobAssignment): Vendor
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor || $jobAssignment->vendor_id !== $vendor->id, 403);

        return $vendor;
    }

    /**
     * Normalizes the job's underlying Engagement/ServiceOrder into one
     * shape the detail page can render regardless of type: what the
     * client asked for (intake questions + their answers), what
     * documents the client was asked to provide (and did), and basic
     * identifying info. Pairs each intake question with its answer
     * server-side so the page is a plain read-only render, not a form
     * re-implementing the wizard's question/answer matching.
     */
    private function assignableDetail(JobAssignment $jobAssignment): ?array
    {
        if ($jobAssignment->assignable_type === Engagement::class) {
            $engagement = Engagement::with(['client:id,name', 'package', 'documents'])
                ->find($jobAssignment->assignable_id);

            if (! $engagement) {
                return null;
            }

            return [
                'type' => 'engagement',
                'type_label' => 'Business Registration',
                'reference' => $engagement->reference,
                'client_name' => $engagement->client?->name,
                'service_name' => $engagement->package?->name,
                'intake' => $this->pairIntake($engagement->package?->intake_questions ?? [], $engagement->answers ?? []),
                'required_documents' => $engagement->package?->intake_required_documents ?? [],
                'client_documents' => $this->clientDocuments($engagement),
            ];
        }

        if ($jobAssignment->assignable_type === ServiceOrder::class) {
            $order = ServiceOrder::with(['client:id,name', 'service', 'documents'])
                ->find($jobAssignment->assignable_id);

            if (! $order) {
                return null;
            }

            return [
                'type' => 'service-order',
                'type_label' => 'Service Order',
                'reference' => $order->reference,
                'client_name' => $order->client?->name,
                'service_name' => $order->service?->name,
                'intake' => $this->pairIntake($order->service?->intake_questions ?? [], $order->details['answers'] ?? []),
                'required_documents' => $order->service?->intake_required_documents ?? [],
                'client_documents' => $this->clientDocuments($order),
            ];
        }

        return null;
    }

    /**
     * @param array<int, array{key: string, label: string}> $questions
     * @param array<string, string> $answers
     */
    private function pairIntake(array $questions, array $answers): array
    {
        return collect($questions)
            ->map(fn ($q) => [
                'label' => $q['label'] ?? $q['key'] ?? 'Question',
                'answer' => $answers[$q['key'] ?? ''] ?? null,
            ])
            ->values()
            ->all();
    }

    private function clientDocuments(Engagement|ServiceOrder $documentable): array
    {
        return $documentable->documents->map(fn (Document $d) => [
            'id' => $d->id,
            'type' => $d->type,
            'original_filename' => $d->original_filename,
            'status' => $d->status,
        ])->values()->all();
    }
}
