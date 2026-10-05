<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\NewsletterSubscriber;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Staff-facing view of newsletter signups collected from the "Get
 * business tips in your inbox" card (cta-footer.jsx). Read-only over
 * how a row gets created — that table is only ever written by the
 * public NewsletterSubscriptionController — the one write action here
 * is updateStatus(), for staff to unsubscribe an address on request
 * (or resubscribe one) without the subscriber needing an account.
 *
 * One flat page, no separate Show — mirrors Admin\QuoteRequestController:
 * an email address plus a status has nothing left to expand into a
 * detail page.
 */
class NewsletterSubscriberController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(NewsletterSubscriber::STATUSES)],
            'search' => ['nullable', 'string', 'max:255'],
        ]);

        $subscribers = NewsletterSubscriber::query()
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($filters['search'] ?? null, fn ($q, $search) => $q->where('email', 'like', "%{$search}%"))
            ->latest()
            ->paginate(30)
            ->withQueryString();

        return Inertia::render('admin/newsletter-subscribers/Index', [
            'subscribers' => $subscribers,
            'filters' => $filters,
            'statuses' => NewsletterSubscriber::STATUSES,
            'counts' => [
                'active' => NewsletterSubscriber::status(NewsletterSubscriber::STATUS_ACTIVE)->count(),
                'total' => NewsletterSubscriber::count(),
            ],
        ]);
    }

    public function updateStatus(Request $request, NewsletterSubscriber $newsletterSubscriber): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(NewsletterSubscriber::STATUSES)],
        ]);

        $newsletterSubscriber->update([
            'status' => $validated['status'],
            'unsubscribed_at' => $validated['status'] === NewsletterSubscriber::STATUS_UNSUBSCRIBED ? now() : null,
        ]);

        return back()->with('success', 'Subscriber updated.');
    }
}
