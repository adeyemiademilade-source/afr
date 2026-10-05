<?php

namespace App\Http\Controllers;

use App\Models\CallBooking;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Public/guest endpoint every "Book a call" / "Speak to an advisor" /
 * "Talk to an Advisor now!" CTA on the marketing site submits to —
 * business-registration, services (sidebar CTA), packages, contacts,
 * blog, document-templates, and the guest-chat widget's header
 * banner. No auth required, same policy as quote-requests/
 * cac-name-search/domain-name-search: nothing is provisioned here,
 * it's a lead for staff to pick up and assign an advisor to
 * (Admin\CallBookingController), not an order or appointment on its
 * own.
 */
class CallBookingController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();

        // Authenticated clients already have a name/email on the
        // account — only require the guest fields when there's no
        // logged-in user to fall back to, same as QuoteRequestController.
        $validated = $request->validate([
            'name' => [$user ? 'nullable' : 'required', 'string', 'max:255'],
            'email' => [$user ? 'nullable' : 'required', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'preferred_date' => ['nullable', 'date', 'after_or_equal:today'],
            'preferred_time' => ['nullable', 'string', 'max:64'],
            'topic' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $client = $user?->client;

        CallBooking::create([
            'client_id' => $client?->id,
            'name' => $user?->name ?? $validated['name'],
            'email' => $user?->email ?? $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'preferred_date' => $validated['preferred_date'] ?? null,
            'preferred_time' => $validated['preferred_time'] ?? null,
            'topic' => $validated['topic'] ?? null,
            'notes' => $validated['notes'] ?? null,
            'status' => CallBooking::STATUS_PENDING,
        ]);

        return back()->with('success', "Thanks — we've received your request and will confirm a time shortly.");
    }
}
