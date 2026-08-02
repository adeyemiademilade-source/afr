<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\Engagement;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;

class DocumentController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'engagement_id' => ['required', 'exists:engagements,id'],
            'type' => ['required', 'string'],
            'file' => ['required', 'file', 'max:10240', 'mimes:pdf,jpg,jpeg,png'],
        ]);

        $engagement = Engagement::findOrFail($validated['engagement_id']);
        $client = $request->user()->client;
        abort_unless($engagement->client_id === $client->id, 403);

        $file = $request->file('file');
        $filePath = $file->store('documents/' . $engagement->id, 'local');

        Document::create([
            'client_id' => $client->id,
            'engagement_id' => $engagement->id,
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
}