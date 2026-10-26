<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\CallBooking;
use App\Notifications\CallBookingAssignedNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Staff-facing view of "Book a call" / "Speak to an advisor" requests
 * submitted from the marketing site (see CallBookingController's doc
 * comment for the full list of CTAs). One flat page, no separate
 * Show — mirrors Admin\QuoteRequestController. Two write actions:
 * assign() is the main one (pick an advisor + confirm a time), and
 * updateStatus() is a quick status-only flip for marking a booking
 * completed/cancelled without re-touching the assignment.
 */
class CallBookingController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(CallBooking::STATUSES)],
            'search' => ['nullable', 'string', 'max:255'],
        ]);

        $bookings = CallBooking::query()
            ->with([
                'client:id,user_id',
                'client.user:id,name',
                'advisor:id,user_id',
                'advisor.user:id,name',
                'assignedBy:id,name',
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

        \App\Support\Attention::flag($bookings);

        return Inertia::render('admin/call-bookings/Index', [
            'bookings' => $bookings,
            'filters' => $filters,
            'statuses' => CallBooking::STATUSES,
            'counts' => [
                'pending' => CallBooking::status(CallBooking::STATUS_PENDING)->count(),
                'total' => CallBooking::count(),
            ],
            // Only verified advisors can be assigned a call — same rule
            // ClientController::assignAdvisor() enforces for client
            // ownership.
            'advisors' => Advisor::query()
                ->where('verification_status', 'verified')
                ->with('user:id,name')
                ->get(['id', 'user_id'])
                ->map(fn (Advisor $a) => ['id' => $a->id, 'name' => $a->user?->name])
                ->values(),
        ]);
    }

    public function assign(Request $request, CallBooking $callBooking): RedirectResponse
    {
        $validated = $request->validate([
            'advisor_id' => ['nullable', 'exists:advisors,id'],
            'scheduled_at' => ['nullable', 'date'],
        ]);

        $advisor = null;
        if ($validated['advisor_id'] ?? null) {
            $advisor = Advisor::findOrFail($validated['advisor_id']);

            abort_if(
                $advisor->verification_status !== 'verified',
                422,
                'This advisor cannot be assigned calls yet, pending a review of their profile.'
            );
        }

        $callBooking->update([
            'advisor_id' => $advisor?->id,
            'scheduled_at' => $validated['scheduled_at'] ?? null,
            'status' => $advisor ? CallBooking::STATUS_ASSIGNED : CallBooking::STATUS_PENDING,
            'assigned_by' => $advisor ? $request->user()->id : null,
            'assigned_at' => $advisor ? now() : null,
        ]);

        if ($advisor?->user) {
            $advisor->user->notify(new CallBookingAssignedNotification($callBooking->fresh()));
        }

        return back()->with('success', 'Call booking updated.');
    }

    public function updateStatus(Request $request, CallBooking $callBooking): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(CallBooking::STATUSES)],
        ]);

        $callBooking->update(['status' => $validated['status']]);

        return back()->with('success', 'Call booking updated.');
    }
}
