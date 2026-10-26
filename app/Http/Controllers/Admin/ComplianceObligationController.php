<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Concerns\GuardsVendorMutations;
use App\Models\ComplianceObligation;
use App\Services\ComplianceObligationGenerator;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ComplianceObligationController extends Controller
{
    use GuardsVendorMutations;

    public function index(Request $request): Response
    {
        $this->denyVendor();

        $obligations = ComplianceObligation::query()
            ->with([
                'client:id,name',
                'engagement:id,reference',
                // So the index can show which specific filing generated
                // an auto-created obligation (see
                // ComplianceObligationGenerator) — null for anything
                // created manually or not tied to a specific order.
                'serviceOrder:id,service_id',
                'serviceOrder.service:id,name',
            ])
            ->when($request->string('status')->toString(), fn ($q, $status) =>
                $q->where('status', $status)
            )
            ->orderBy('due_date')
            ->paginate(20)
            ->withQueryString();

        \App\Support\Attention::flag($obligations);

        return Inertia::render('admin/compliance/Index', [
            'obligations' => $obligations,
            'filters' => $request->only(['status']),
        ]);
    }

    public function store(Request $request): \Illuminate\Http\RedirectResponse
    {
        // Compliance obligations aren't a JobAssignment-assignable type —
        // there's no "this is the vendor's own job" case here, so vendor
        // is denied outright rather than ownership-scoped.
        $this->denyVendor();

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
     * "Mark done" button. For an auto-generated, recurring obligation
     * (annual returns, VAT — see ComplianceObligationGenerator), this
     * is also what spawns the NEXT cycle: there's no scheduled job
     * creating next month's VAT return or next year's annual return in
     * advance, it's generated the moment the current one is closed out.
     * No-op for manually-created obligations (no service_order_id to
     * chain a rule from).
     */
    public function markDone(ComplianceObligation $obligation): \Illuminate\Http\RedirectResponse
    {
        $this->denyVendor();

        $obligation->update([
            'status' => 'completed',
            'completed_at' => now(),
        ]);

        ComplianceObligationGenerator::generateNextCycle($obligation);

        return back()->with('status', 'Marked as completed.');
    }

    /**
     * "Send Reminders" button.
     */
    public function sendReminder(ComplianceObligation $obligation): \Illuminate\Http\RedirectResponse
    {
        $this->denyVendor();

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
        $this->denyVendor();

        $obligation->delete();

        return back()->with('status', 'Obligation removed.');
    }
}