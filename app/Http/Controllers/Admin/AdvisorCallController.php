<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\CallBooking;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Advisor's own view of the "Book a call" requests admin has assigned to
 * them — the call-booking counterpart of My Cases (AdvisorCaseController).
 *
 * Why this exists: Admin\CallBookingController (/admin/call-bookings) sits
 * behind the `call-bookings` module, which advisors don't have, so the link
 * in the "call assigned" notification used to end in a 403 — and there was
 * no way for an advisor to mark a call done. Everything here is scoped to
 * the signed-in advisor's OWN calls (same "never even readable otherwise"
 * rule as My Cases).
 *
 * Routes (routes/admin.php, all role:agent):
 *   GET   my-calls
 *   PATCH my-calls/{callBooking}      status: completed | assigned (undo)
 *
 * Assigning/re-assigning/cancelling a call stays with admin/staff.
 */
class AdvisorCallController extends Controller
{
    /** Finished calls shown below the upcoming ones — keeps the page light. */
    private const HISTORY_LIMIT = 50;

    public function index(Request $request): Response
    {
        $advisor = $this->advisor($request);

        // Upcoming first, soonest at the top; calls with no time agreed yet
        // sink to the bottom of the list rather than hiding.
        $open = CallBooking::query()
            ->where('advisor_id', $advisor->id)
            ->where('status', CallBooking::STATUS_ASSIGNED)
            ->orderByRaw('scheduled_at IS NULL')
            ->orderBy('scheduled_at')
            ->orderBy('id')
            ->get();

        $history = CallBooking::query()
            ->where('advisor_id', $advisor->id)
            ->whereIn('status', [CallBooking::STATUS_COMPLETED, CallBooking::STATUS_CANCELLED])
            ->latest('updated_at')
            ->limit(self::HISTORY_LIMIT)
            ->get();

        return Inertia::render('admin/dashboards/advisor-calls', [
            'calls' => $open->concat($history)->map(fn (CallBooking $b) => $this->payload($b))->values(),
            'counts' => [
                'upcoming' => $open->count(),
                'completed' => CallBooking::query()
                    ->where('advisor_id', $advisor->id)
                    ->where('status', CallBooking::STATUS_COMPLETED)
                    ->count(),
            ],
        ]);
    }

    /**
     * Mark one of their calls done — or put it back to "assigned" if they
     * hit the button by mistake. Cancelling stays an admin decision, and a
     * cancelled call is left exactly as admin set it.
     */
    public function update(Request $request, CallBooking $callBooking): RedirectResponse
    {
        $advisor = $this->advisor($request);

        // Never trust the route param alone: it has to be THEIR booking.
        abort_unless(
            $callBooking->advisor_id !== null && (int) $callBooking->advisor_id === (int) $advisor->id,
            403
        );

        $validated = $request->validate([
            'status' => ['required', Rule::in([CallBooking::STATUS_COMPLETED, CallBooking::STATUS_ASSIGNED])],
        ]);

        if ($callBooking->status === CallBooking::STATUS_CANCELLED) {
            return back()->with('error', 'This call was cancelled, so it can\'t be changed. Ask admin if it should be reopened.');
        }

        $callBooking->update(['status' => $validated['status']]);

        return back()->with(
            'status',
            $validated['status'] === CallBooking::STATUS_COMPLETED ? 'Call marked as done.' : 'Call moved back to upcoming.'
        );
    }

    private function advisor(Request $request): Advisor
    {
        $advisor = $request->user()->advisor;

        abort_if(! $advisor, 403, 'No advisor profile is linked to this account.');

        return $advisor;
    }

    private function payload(CallBooking $b): array
    {
        return [
            'id' => $b->id,
            'reference' => $b->reference,
            'name' => $b->name,
            'email' => $b->email,
            'phone' => $b->phone,
            'topic' => $b->topic,
            'notes' => $b->notes,
            // What the caller asked for, vs. scheduled_at = what admin confirmed.
            'preferred_date' => $b->preferred_date?->toDateString(),
            'preferred_time' => $b->preferred_time,
            'scheduled_at' => $b->scheduled_at?->toIso8601String(),
            'assigned_at' => $b->assigned_at?->toIso8601String(),
            'status' => $b->status,
            'update_url' => route('admin.advisor.calls.update', $b->id),
        ];
    }
}
