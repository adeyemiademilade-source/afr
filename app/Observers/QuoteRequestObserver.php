<?php

namespace App\Observers;

use App\Enums\UserRole;
use App\Models\QuoteRequest;
use App\Models\User;
use App\Notifications\QuoteRequestSubmittedNotification;
use Illuminate\Support\Facades\Notification;

/**
 * Notifies admin/staff the moment a guest submits the "Custom quote"
 * form (QuoteRequestController::store()) — this is the create-time
 * counterpart to Admin\DashboardController::attention()'s
 * 'quote_requests_pending' card, which previously had no real-time
 * notification behind it at all (the card only ever surfaced the count
 * if someone happened to load the dashboard). Mirrors VendorObserver's
 * reviewer-broadcast pattern exactly.
 */
class QuoteRequestObserver
{
    public function created(QuoteRequest $quoteRequest): void
    {
        $reviewers = User::whereIn('role', [UserRole::Admin->value, UserRole::Staff->value])->get();

        Notification::send($reviewers, new QuoteRequestSubmittedNotification($quoteRequest));
    }
}
