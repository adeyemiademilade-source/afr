<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Document;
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
            'type' => ['required', 'string'],
            'file' => ['required', 'file', 'max:10240', 'mimes:pdf,jpg,jpeg,png'],
        ]);

        $client = $request->user()->client;
        abort_unless($client, 403, 'No client profile found for this account.');

        $documentable = $this->resolveDocumentable($validated['documentable_type'], $validated['documentable_id']);
        abort_unless($documentable->client_id === $client->id, 403);

        $file = $request->file('file');
        $filePath = $file->store('documents/' . $validated['documentable_type'] . '/' . $documentable->id, 'local');

        Document::create([
            'client_id' => $client->id,
            'documentable_type' => get_class($documentable),
            'documentable_id' => $documentable->id,
            'type' => $validated['type'],
            'file_path' => $filePath,
            'original_filename' => $file->getClientOriginalName(),
            'mime_type' => $file->getMimeType(),
            'size_bytes' => $file->getSize(),
            'status' => 'pending',
        ]);

        return back()->with('status', 'Document uploaded.');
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