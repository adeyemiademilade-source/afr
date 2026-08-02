<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Document;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class DocumentController extends Controller
{
    public function index(Request $request): Response
    {
        $documents = Document::query()
            ->with(['client:id,name', 'engagement:id,reference'])
            ->when($request->string('status')->toString(), fn ($q, $status) =>
                $q->where('status', $status)
            )
            ->latest()
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('admin/documents/Index', [
            'documents' => $documents,
            'filters' => $request->only(['status']),
        ]);
    }

    public function store(Request $request): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'engagement_id' => ['nullable', 'exists:engagements,id'],
            'type' => ['required', 'string', 'max:255'],
            'file' => ['required', 'file', 'max:10240'], // 10 MB
        ]);

        $path = $request->file('file')->store('documents', 'local');

        Document::create([
            'client_id' => $validated['client_id'],
            'engagement_id' => $validated['engagement_id'] ?? null,
            'type' => $validated['type'],
            'file_path' => $path,
            'original_filename' => $request->file('file')->getClientOriginalName(),
            'mime_type' => $request->file('file')->getMimeType(),
            'size_bytes' => $request->file('file')->getSize(),
            'status' => 'pending',
            'uploaded_by' => $this->currentAdvisorId(),
        ]);

        return back()->with('status', 'Document uploaded.');
    }

    public function preview(Document $document)
    {
        return \Illuminate\Support\Facades\Storage::disk('local')->response(
            $document->file_path,
            $document->original_filename,
            ['Content-Type' => $document->mime_type]
        );
    }

    public function approve(Document $document): \Illuminate\Http\RedirectResponse
    {
        $document->update([
            'status' => 'approved',
            'rejection_reason' => null,
            'reviewed_by' => $this->currentAdvisorId(),
            'reviewed_at' => now(),
        ]);

        if ($document->engagement) {
            $document->engagement->increment('documents_uploaded');
        }

        return back()->with('status', 'Document approved.');
    }

    public function reject(Request $request, Document $document): \Illuminate\Http\RedirectResponse
    {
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

        if ($wasApproved && $document->engagement) {
            $document->engagement->decrement('documents_uploaded');
        }

        return back()->with('status', 'Document rejected.');
    }

    public function destroy(Document $document): \Illuminate\Http\RedirectResponse
    {
        if ($document->status === 'approved' && $document->engagement) {
            $document->engagement->decrement('documents_uploaded');
        }

        $document->delete();

        return back()->with('status', 'Document removed.');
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