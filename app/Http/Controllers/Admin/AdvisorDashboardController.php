<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CallBooking;
use App\Models\Module;
use App\Support\AdvisorCases;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Advisor's portal home (role:agent only — see routes/admin.php).
 *
 * The advisor equivalent of Admin\DashboardController: a read-only rollup,
 * scoped strictly to the advisor's OWN work. It reads the same case list
 * as My Cases (App\Support\AdvisorCases::rows) — engagements they own,
 * engagements where they hold some filings, and standalone service orders
 * — so the two pages can never disagree about what's "assigned".
 */
class AdvisorDashboardController extends Controller
{
    public function index(Request $request): Response|RedirectResponse
    {
        $advisor = $request->user()->advisor;

        // A newly added advisor who hasn't submitted their profile yet is
        // taken to the profile form once per session. Not a lock: the flag is
        // set before redirecting, so going back to the dashboard works.
        if ($advisor
            && $advisor->verification_status === 'pending'
            && empty($advisor->profile_submitted_at)
            && ! $request->session()->has('advisor_profile_prompted')
        ) {
            $request->session()->put('advisor_profile_prompted', true);

            return redirect()->route('admin.advisor.profile.edit');
        }

        $rows = $advisor ? AdvisorCases::rows($advisor) : collect();

        $isOpen = fn (array $r) => ! in_array($r['status'], ['completed', 'cancelled'], true);
        $open = $rows->filter($isOpen)->values();

        // Calls admin booked with this advisor (see AdvisorCallController).
        // "Overdue" = assigned, with a confirmed time that has already passed.
        $upcomingCalls = $advisor
            ? CallBooking::query()
                ->where('advisor_id', $advisor->id)
                ->where('status', CallBooking::STATUS_ASSIGNED)
                ->orderByRaw('scheduled_at IS NULL')
                ->orderBy('scheduled_at')
                ->orderBy('id')
                ->get()
            : new Collection();
        $overdueCalls = $upcomingCalls->filter(fn (CallBooking $c) => $c->scheduled_at && $c->scheduled_at->isPast())->count();

        return Inertia::render('admin/dashboards/advisor', [
            'advisor' => $advisor ? [
                'title' => $advisor->title,
                'department' => $advisor->department,
                'verification_status' => $advisor->verification_status,
                'max_cases' => (int) $advisor->max_cases,
                'profile_complete' => filled($advisor->title) && filled($advisor->department)
                    && filled($advisor->location) && filled($advisor->bio)
                    && filled($advisor->document_path),
            ] : null,
            'kpis' => [
                'open_cases' => $open->count(),
                'total_cases' => $rows->count(),
                'completed_cases' => $rows->where('status', 'completed')->count(),
                'documents_to_review' => (int) $rows->sum('documents_pending'),
                'max_cases' => (int) ($advisor?->max_cases ?? 0),
            ],
            'slaHealth' => [
                'total' => $open->count(),
                'on_track' => $open->where('sla_status', 'on_track')->count(),
                'at_risk' => $open->where('sla_status', 'at_risk')->count(),
                'breached' => $open->where('sla_status', 'breached')->count(),
            ],
            'casesByStatus' => collect([
                'pending_payment' => 'Awaiting payment',
                'in_progress' => 'In progress',
                'completed' => 'Completed',
                'cancelled' => 'Cancelled',
            ])->map(fn (string $label, string $status) => [
                'status' => $status,
                'label' => $label,
                'count' => $rows->where('status', $status)->count(),
            ])->values(),
            'attention' => [
                'sla_breached' => $open->where('sla_status', 'breached')->count(),
                'sla_at_risk' => $open->where('sla_status', 'at_risk')->count(),
                'documents_to_review' => (int) $rows->sum('documents_pending'),
                'awaiting_documents' => $open->filter(
                    fn (array $r) => $r['documents_required'] > $r['documents_uploaded']
                )->count(),
                'calls_overdue' => $overdueCalls,
            ],
            'calls' => [
                'upcoming' => $upcomingCalls->count(),
                'overdue' => $overdueCalls,
                // Soonest first (unscheduled ones last), just enough for the card.
                'next' => $upcomingCalls->take(3)->map(fn (CallBooking $c) => [
                    'id' => $c->id,
                    'name' => $c->name,
                    'topic' => $c->topic,
                    'scheduled_at' => $c->scheduled_at?->toIso8601String(),
                ])->values(),
            ],
            'recentCases' => $rows->take(6)->values(),
            'modules' => Module::accessibleTo('agent')->map(fn (Module $m) => [
                'label' => $m->label,
                'description' => $m->description,
                'route' => $m->route_name,
            ])->values(),
        ]);
    }
}