<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advisor;
use App\Models\Engagement;
use App\Models\JobAssignment;
use App\Models\Vendor;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class EngagementController extends Controller
{
    public function index(Request $request): Response
    {
        $view = $request->string('view')->toString() ?: 'list';

        $query = Engagement::query()
            ->with(['client:id,name', 'advisor:id,title', 'advisor.user:id,name', 'package:id,name,service_type'])
            ->when($request->string('status')->toString(), fn ($q, $status) =>
                $q->where('status', $status)
            )
            ->when($request->string('sla_status')->toString(), fn ($q, $sla) =>
                $q->where('sla_status', $sla)
            )
            ->latest();

        $engagements = $view === 'board' ? null : $query->paginate(20)->withQueryString();
        $boardEngagements = $view === 'board' ? $query->get() : null;

        // Attach each engagement's current vendor assignment (if any) —
        // same approach used for branding/digital-marketing orders, no
        // morphMany relation needed on Engagement itself. Covers both
        // the list view (paginated) and board view (plain collection).
        $ids = $view === 'board'
            ? $boardEngagements->pluck('id')
            : collect($engagements->items())->pluck('id');

        $assignments = JobAssignment::where('assignable_type', Engagement::class)
            ->whereIn('assignable_id', $ids)
            ->with('vendor:id,name')
            ->latest()
            ->get()
            ->unique('assignable_id')
            ->keyBy('assignable_id');

        if ($view === 'board') {
            $boardEngagements->each(fn ($e) => $e->vendor_assignment = $assignments->get($e->id));
        } else {
            $engagements->getCollection()->each(fn ($e) => $e->vendor_assignment = $assignments->get($e->id));
        }

        return Inertia::render('admin/engagements/Index', [
            // Board view needs every matching engagement grouped by status,
            // not one paginated page, so it skips paginate() entirely.
            'engagements' => $engagements,
            'boardEngagements' => $boardEngagements,
            'view' => $view,
            'filters' => $request->only(['status', 'sla_status']),
            'vendors' => Vendor::where('is_active', true)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'advisor_id' => ['nullable', 'exists:advisors,id'],
            'package_id' => ['required', 'exists:packages,id'],
            'documents_required' => ['required', 'integer', 'min:0'],
            'notes' => ['nullable', 'string'],
        ]);

        $package = \App\Models\Package::findOrFail($validated['package_id']);

        Engagement::create([
            ...$validated,
            'status' => 'draft',
            'sla_status' => 'on_track',
            'amount' => $package->price,
            'paid' => false,
            'documents_uploaded' => 0,
        ]);

        return back()->with('status', 'Engagement created.');
    }

    public function update(Request $request, Engagement $engagement): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'in:draft,pending_payment,payment_received,documents_requested,documents_received,cac_submitted,cac_processing,cac_approved,cac_rejected,completed,cancelled'],
            'sla_status' => ['sometimes', 'in:on_track,at_risk,breached'],
            'notes' => ['sometimes', 'nullable', 'string'],
        ]);

        if (($validated['status'] ?? null) === 'completed' && ! $engagement->completed_at) {
            $validated['completed_at'] = now();
        }

        $engagement->update($validated);

        return back()->with('status', 'Engagement updated.');
    }

    public function assignAdvisor(Request $request, Engagement $engagement): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'advisor_id' => ['required', 'exists:advisors,id'],
        ]);

        $advisor = Advisor::findOrFail($validated['advisor_id']);

        if ($advisor->activeEngagements()->count() >= $advisor->max_cases) {
            return back()->withErrors(['advisor_id' => 'This advisor is already at capacity.']);
        }

        $engagement->update(['advisor_id' => $advisor->id]);

        return back()->with('status', 'Advisor assigned.');
    }

    public function destroy(Engagement $engagement): \Illuminate\Http\RedirectResponse
    {
        $engagement->delete();

        return back()->with('status', 'Engagement removed.');
    }
}