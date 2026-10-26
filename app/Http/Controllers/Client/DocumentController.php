<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Models\ServiceOrder;
use App\Support\CaseActivityLog;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;

class DocumentController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'documentable_type' => ['required', 'string', 'in:' . implode(',', array_keys(Document::DOCUMENTABLE_TYPES))],
            'documentable_id' => ['required', 'integer'],
            'type' => ['required', 'string', 'max:255'],
            // Free-text label for a client-added extra (type 'other'),
            // same field the order wizard's "+" button sends.
            'description' => ['nullable', 'string', 'max:500'],
            // Set when this upload answers an advisor's "please send us X".
            'document_request_id' => ['nullable', 'integer'],
            'file' => ['required', 'file', 'max:10240', 'mimes:pdf,jpg,jpeg,png'],
        ]);

        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $documentable = $this->resolveDocumentable($validated['documentable_type'], $validated['documentable_id']);
        abort_unless($documentable->client_id === $client->id, 403);

        // An answer to an open request must be for THIS client's THIS case or
        // filing — a request id from anywhere else is a 404, never trusted.
        $documentRequest = null;

        if (! empty($validated['document_request_id'])) {
            $documentRequest = DocumentRequest::open()
                ->where('client_id', $client->id)
                ->where('documentable_type', get_class($documentable))
                ->where('documentable_id', $documentable->id)
                ->findOrFail($validated['document_request_id']);
        }

        $file = $request->file('file');
        $filePath = $file->store('documents/' . $validated['documentable_type'] . '/' . $documentable->id, 'local');

        $document = Document::create([
            'client_id' => $client->id,
            'documentable_type' => get_class($documentable),
            'documentable_id' => $documentable->id,
            // A request is for a one-off document, labelled by what was asked.
            'type' => $documentRequest ? 'other' : $validated['type'],
            'description' => $documentRequest ? $documentRequest->label : ($validated['description'] ?? null),
            'file_path' => $filePath,
            'original_filename' => $file->getClientOriginalName(),
            'mime_type' => $file->getMimeType(),
            'size_bytes' => $file->getSize(),
            'status' => 'pending',
        ]);

        if ($documentRequest) {
            $documentRequest->update([
                'status' => DocumentRequest::STATUS_FULFILLED,
                'fulfilled_document_id' => $document->id,
                'fulfilled_at' => now(),
            ]);

            CaseActivityLog::record(
                'document_request_fulfilled',
                $documentable instanceof ServiceOrder ? $documentable->engagement_id : $documentable->id,
                $documentable instanceof ServiceOrder ? $documentable->id : null,
                ['label' => $documentRequest->label, 'document_id' => $document->id]
            );
        }

        return back()->with('status', 'Document uploaded.');
    }

    /**
     * Swaps the file on one of the client's own documents. Allowed while
     * the document is still pending or was rejected — an approved
     * document is locked. The new file goes back to "pending" review and
     * any earlier rejection reason is cleared. Posted as a normal
     * multipart POST (PHP doesn't parse files out of PATCH/PUT bodies).
     */
    public function replace(Request $request, Document $document): RedirectResponse
    {
        abort_unless($document->client_id === $request->user()->client?->id, 403);
        abort_unless($document->source === 'client', 403, 'Documents provided by DASFORMATION cannot be replaced.');
        abort_unless(in_array($document->status, ['pending', 'rejected'], true), 422, 'An approved document can no longer be replaced.');

        $documentable = $document->documentable;
        abort_unless($documentable, 404);
        abort_if(
            method_exists($documentable, 'isClientEditable') && ! $documentable->isClientEditable(),
            422,
            'This order is closed and can no longer be edited.'
        );

        $validated = $request->validate([
            'file' => ['required', 'file', 'max:10240', 'mimes:pdf,jpg,jpeg,png'],
        ]);

        $alias = array_search(get_class($documentable), Document::DOCUMENTABLE_TYPES, true) ?: 'documents';
        $file = $validated['file'];
        $newPath = $file->store('documents/' . $alias . '/' . $document->documentable_id, 'local');

        $oldPath = $document->file_path;

        $document->update([
            'file_path' => $newPath,
            'original_filename' => $file->getClientOriginalName(),
            'mime_type' => $file->getMimeType(),
            'size_bytes' => $file->getSize(),
            'status' => 'pending',
            'rejection_reason' => null,
            'reviewed_by' => null,
            'reviewed_at' => null,
        ]);

        // Only after the row points at the new file.
        Storage::disk('local')->delete($oldPath);

        return back()->with('status', 'Document replaced.');
    }

    public function preview(Document $document)
    {
        abort_unless($document->client_id === request()->user()->client->id, 403);

        return Storage::disk('local')->response(
            $document->file_path,
            $document->original_filename,
            ['Content-Type' => $document->mime_type]
        );
    }

    public function destroy(Document $document): RedirectResponse
    {
        abort_unless($document->client_id === request()->user()->client->id, 403);
        // Staff-provided documents are stored as 'pending' too (there's
        // nothing for staff to approve), so the status check below alone
        // would let a client delete something the team put on file.
        abort_unless($document->source === 'client', 403, 'Documents provided by DASFORMATION cannot be removed.');
        abort_unless($document->status === 'pending', 422, 'Only a pending document can be removed.');

        Storage::disk('local')->delete($document->file_path);
        $document->delete();

        return back()->with('status', 'Document removed.');
    }

    /**
     * Resolves a whitelisted-alias/id pair to the real model — never
     * trusts a raw class name from the request, same pattern as
     * Client\PaymentController::resolvePayable.
     */
    protected function resolveDocumentable(string $alias, int $id)
    {
        $modelClass = Document::DOCUMENTABLE_TYPES[$alias];

        return $modelClass::findOrFail($id);
    }
}