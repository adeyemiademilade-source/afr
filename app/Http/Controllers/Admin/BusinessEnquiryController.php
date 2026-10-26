<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BusinessEnquiry;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Staff-facing view of general enquiries submitted from the "Tell us
 * about your business" form on /contacts. Read-only over the enquiry
 * itself — that table is only ever written by the public
 * BusinessEnquiryController — the one write action here is
 * updateStatus(), for staff to track where each enquiry is in their
 * own follow-up process, mirroring Admin\QuoteRequestController.
 *
 * One flat page, no separate Show — every field is short enough to
 * expand inline, same reasoning as Admin\QuoteRequestController.
 */
class BusinessEnquiryController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(BusinessEnquiry::STATUSES)],
            'search' => ['nullable', 'string', 'max:255'],
        ]);

        $enquiries = BusinessEnquiry::query()
            ->with('handledBy:id,name')
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($filters['search'] ?? null, fn ($q, $search) => $q->where(function ($q) use ($search) {
                $q->where('first_name', 'like', "%{$search}%")
                    ->orWhere('last_name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('company', 'like', "%{$search}%")
                    ->orWhere('reference', 'like', "%{$search}%");
            }))
            ->latest()
            ->paginate(20)
            ->withQueryString();

        \App\Support\Attention::flag($enquiries);

        return Inertia::render('admin/business-enquiries/Index', [
            'enquiries' => $enquiries,
            'filters' => $filters,
            'statuses' => BusinessEnquiry::STATUSES,
            'counts' => [
                'pending' => BusinessEnquiry::status(BusinessEnquiry::STATUS_PENDING)->count(),
                'total' => BusinessEnquiry::count(),
            ],
        ]);
    }

    public function updateStatus(Request $request, BusinessEnquiry $businessEnquiry): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(BusinessEnquiry::STATUSES)],
        ]);

        $businessEnquiry->update([
            'status' => $validated['status'],
            'handled_by' => $request->user()->id,
        ]);

        return back()->with('success', 'Enquiry updated.');
    }
}
