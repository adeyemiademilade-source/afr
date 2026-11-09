<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\QuoteRequest;
use App\Models\Service;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Staff-facing view of custom-quote requests submitted from the
 * Services marketplace section of /packages. Read-only over the
 * request itself — that table is only ever written by the public
 * QuoteRequestController — the one write action here is updateStatus(),
 * for staff to track where each request is in their own follow-up
 * process. Converting a request into real orders still happens the
 * normal way (Client\ServiceOrderController, one at a time per
 * service) — this controller doesn't do that for staff. Staff can instead
 * raise a priced invoice for the request (Admin\QuoteInvoiceController),
 * which the sender pays online.
 *
 * One flat page, no separate Show — mirrors Admin\DomainNameSearchController
 * (also a single Index.tsx). Each row's full `services` snapshot
 * (name/price/answers, already denormalized on the row — see
 * QuoteRequest's migration doc comment) is enough to expand inline,
 * so there's nothing a separate detail page would add.
 */
class QuoteRequestController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(QuoteRequest::STATUSES)],
            'search' => ['nullable', 'string', 'max:255'],
        ]);

        $requests = QuoteRequest::query()
            ->with([
                'client:id,user_id', 'client.user:id,name', 'handledBy:id,name',
                'invoices' => fn ($q) => $q->latest('id'),
            ])
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($filters['search'] ?? null, fn ($q, $search) => $q->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('reference', 'like', "%{$search}%");
            }))
            ->latest()
            ->paginate(20)
            ->withQueryString();

        \App\Support\Attention::flag($requests);

        return Inertia::render('admin/quote-requests/Index', [
            'requests' => $requests,
            'filters' => $filters,
            'statuses' => QuoteRequest::STATUSES,
            // Catalogue for the "Raise invoice" panel's add-a-service picker.
            // toBase(): plain rows, so Service's appended accessors (which
            // need relations loaded) are never evaluated.
            'catalog' => Service::query()
                ->where('is_active', true)
                ->orderBy('name')
                ->toBase()
                ->get(['id', 'name', 'price']),
            'counts' => [
                'pending' => QuoteRequest::status(QuoteRequest::STATUS_PENDING)->count(),
                'total' => QuoteRequest::count(),
            ],
        ]);
    }

    public function updateStatus(Request $request, QuoteRequest $quoteRequest): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(QuoteRequest::STATUSES)],
        ]);

        $quoteRequest->update([
            'status' => $validated['status'],
            'handled_by' => $request->user()->id,
        ]);

        return back()->with('success', 'Quote request updated.');
    }
}
