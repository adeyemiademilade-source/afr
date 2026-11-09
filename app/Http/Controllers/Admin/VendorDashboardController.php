<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Module;
use App\Models\VendorPayment;
use App\Support\VendorJobs;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Vendor's portal home (role:vendor only — see routes/admin.php).
 *
 * The vendor twin of AdvisorDashboardController: a read-only rollup scoped
 * strictly to the vendor's OWN work. It reads the same rows as My Jobs and
 * My Payments (App\Support\VendorJobs::rows) so the three can never
 * disagree about what's assigned, invoiced or paid.
 */
class VendorDashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $vendor = $user->vendor;

        $rows = $vendor ? VendorJobs::rows($vendor) : collect();
        // A declined assignment isn't the vendor's open work any more.
        $open = $rows->filter(fn (array $r) => $r['status'] !== 'completed' && $r['acceptance_status'] !== 'declined')->values();
        $money = VendorJobs::totals($rows);
        $byId = $rows->keyBy('id');

        $recentPayments = $vendor
            ? $vendor->payments()->latest('paid_at')->latest('id')->limit(4)->get()
                ->map(fn (VendorPayment $p) => [
                    'id' => $p->id,
                    'reference' => $p->reference,
                    'amount' => (float) $p->amount,
                    'paid_at' => $p->paid_at?->toIso8601String(),
                    'confirmation_status' => $p->confirmation_status,
                    'job_reference' => $byId->get($p->job_assignment_id)['reference'] ?? null,
                ])->values()
            : collect();

        $invoiceLabels = [
            'draft' => 'No invoice',
            'submitted' => 'In review',
            'approved' => 'Approved',
            'returned' => 'Returned',
        ];

        return Inertia::render('admin/dashboards/vendor', [
            'vendor' => $vendor ? [
                'name' => $vendor->name,
                'category' => $vendor->category,
                'verification_status' => $vendor->verification_status ?: 'pending',
                'verification_notes' => $vendor->verification_notes,
                'profile_complete' => filled($vendor->contact_name) && filled($vendor->email)
                    && filled($vendor->phone) && filled($vendor->address)
                    && filled($vendor->document_path),
                'has_bank_details' => (bool) $vendor->has_bank_details,
                'suspension_reason' => $vendor->suspension_reason,
                // Onboarding progress, and whether the partnership agreement
                // is waiting on them.
                'steps' => $vendor->onboardingSteps(),
                'agreement_needed' => $vendor->agreementIsRequested(),
            ] : null,
            'kpis' => [
                'open_jobs' => $open->count(),
                'total_jobs' => $rows->count(),
                'completed_jobs' => $rows->where('status', 'completed')->count(),
                'in_review_count' => $money['in_review_count'],
                'in_review_amount' => $money['in_review_amount'],
                'outstanding_amount' => $money['outstanding_amount'],
                'paid_amount' => $money['paid_amount'],
            ],
            'invoicePipeline' => collect($invoiceLabels)->map(fn (string $label, string $status) => [
                'status' => $status,
                'label' => $label,
                'count' => $rows->where('invoice_status', $status)->count(),
                'amount' => $status === 'draft' ? 0.0 : (float) $rows->where('invoice_status', $status)->sum('quoted_amount'),
            ])->values(),
            'jobsByStatus' => collect([
                'pending' => 'Not started',
                'in_progress' => 'In progress',
                'on_hold' => 'On hold',
                'completed' => 'Completed',
            ])->map(fn (string $label, string $status) => [
                'status' => $status,
                'label' => $label,
                'count' => $rows->where('status', $status)->count(),
            ])->values(),
            'attention' => [
                'invoices_returned' => $rows->where('invoice_status', 'returned')->count(),
                'payments_to_confirm' => (int) $rows->sum('payments_to_confirm'),
                'invoices_needed' => $rows->where('invoice_needed', true)->count(),
                'not_started' => $rows->where('status', 'pending')->where('acceptance_status', 'accepted')->count(),
                'to_respond' => $rows->where('action', 'respond')->count(),
            ],
            'recentJobs' => $rows->take(6)->values(),
            'recentPayments' => $recentPayments,
            'modules' => Module::accessibleTo('vendor')->map(fn (Module $m) => [
                'label' => $m->label,
                'description' => $m->description,
                'route' => $m->route_name,
            ])->values(),
        ]);
    }
}
