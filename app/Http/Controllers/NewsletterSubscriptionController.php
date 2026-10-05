<?php

namespace App\Http\Controllers;

use App\Models\NewsletterSubscriber;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Public/guest endpoint the "Get business tips in your inbox" card
 * (cta-footer.jsx) submits to, via the reusable
 * <NewsletterSubscribeForm /> component — any other page can reuse
 * that same component against this one endpoint later. No auth
 * required, same policy as call-bookings/quote-requests: this only
 * ever writes a mailing-list row, never a client record or an order.
 */
class NewsletterSubscriptionController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            // Which page/CTA the signup came from (e.g. "footer") —
            // for admin filtering only, never shown back to the
            // subscriber. Free-text rather than an enum since new
            // pages will introduce new sources over time.
            'source' => ['nullable', 'string', 'max:100'],
        ]);

        $email = strtolower($validated['email']);

        $subscriber = NewsletterSubscriber::where('email', $email)->first();

        if ($subscriber && $subscriber->status === NewsletterSubscriber::STATUS_ACTIVE) {
            return back()->with('success', "You're already subscribed — thanks for sticking around.");
        }

        if ($subscriber) {
            // Previously unsubscribed — resubscribing flips the flag
            // back rather than creating a second row for the same
            // address (the column is unique anyway).
            $subscriber->update([
                'status' => NewsletterSubscriber::STATUS_ACTIVE,
                'unsubscribed_at' => null,
                'source' => $validated['source'] ?? $subscriber->source,
            ]);
        } else {
            NewsletterSubscriber::create([
                'email' => $email,
                'source' => $validated['source'] ?? null,
                'status' => NewsletterSubscriber::STATUS_ACTIVE,
            ]);
        }

        return back()->with('success', "You're subscribed — welcome aboard.");
    }
}
