<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ComplianceObligation;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ComplianceObligationController extends Controller
{
    public function index(Request $request): Response
    {
        $obligations = ComplianceObligation::query()
            ->with('client:id,name')
            ->when($request->string('status')->toString(), fn ($q, $status) =>
                $q->where('status', $status)
            )
            ->orderBy('due_date')
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('admin/compliance/Index', [
            'obligations' => $obligations,
            'filters' => $request->only(['status']),
        ]);
    }

    public function store(Request $request): \Illuminate\Http\RedirectResponse
    {
        $validated = $request->validate([
            'client_id' => ['required', 'exists:clients,id'],
            'engagement_id' => ['nullable', 'exists:engagements,id'],
            'type' => ['required', 'in:annual_returns,vat_return,paye_remittance,tcc_renewal,other'],
            'due_date' => ['required', 'date'],
            'notes' => ['nullable', 'string'],
        ]);

        ComplianceObligation::create([
            ...$validated,
            'status' => now()->gt($validated['due_date']) ? 'overdue' : 'upcoming',
        ]);

        return back()->with('status', 'Obligation created.');
    }

    /**
     * "Mark done" button.
     */
    public function markDone(ComplianceObligation $obligation): \Illuminate\Http\RedirectResponse
    {
        $obligation->update([
            'status' => 'completed',
            'completed_at' => now(),
        ]);

        return back()->with('status', 'Marked as completed.');
    }

    /**
     * "Send Reminders" button.
     */
    public function sendReminder(ComplianceObligation $obligation): \Illuminate\Http\RedirectResponse
    {
        // TODO: dispatch the actual reminder notification (email/WhatsApp)
        // to the client here.

        $obligation->update([
            'reminder_count' => $obligation->reminder_count + 1,
            'last_reminder_sent_at' => now(),
        ]);

        return back()->with('status', 'Reminder sent.');
    }

    public function destroy(ComplianceObligation $obligation): \Illuminate\Http\RedirectResponse
    {
        $obligation->delete();

        return back()->with('status', 'Obligation removed.');
    }
}
