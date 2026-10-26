<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\VendorPayment;
use App\Support\VendorJobs;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Vendor's own "My Payments" page — every invoice balance and every
 * disbursement across all their jobs in one place. The vendor counterpart
 * of AdvisorCallController (My Calls): previously payments only showed up
 * one job at a time on the job detail page.
 *
 * Read-only here. Confirming / disputing a payment and downloading its
 * receipt reuse the existing routes in VendorPaymentController, which
 * already re-check ownership.
 *
 * Route (routes/admin.php, role:vendor): GET my-payments
 */
class VendorEarningsController extends Controller
{
    /** Newest payments shown; totals and counts always cover all of them. */
    private const PAYMENT_LIMIT = 100;

    public function index(Request $request): Response
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor, 403, 'No vendor profile is linked to this account.');

        $rows = VendorJobs::rows($vendor);
        $byId = $rows->keyBy('id');

        $payments = $vendor->payments()
            ->latest('paid_at')->latest('id')
            ->limit(self::PAYMENT_LIMIT)
            ->get()
            ->map(function (VendorPayment $p) use ($byId) {
                $job = $byId->get($p->job_assignment_id);

                return [
                    'id' => $p->id,
                    'reference' => $p->reference,
                    'amount' => (float) $p->amount,
                    'method' => $p->method,
                    'transaction_ref' => $p->transaction_ref,
                    'paid_at' => $p->paid_at?->toIso8601String(),
                    'note' => $p->note,
                    'has_receipt' => (bool) $p->receipt_path,
                    'receipt_original_name' => $p->receipt_original_name,
                    'confirmation_status' => $p->confirmation_status,
                    'confirmation_notes' => $p->confirmation_notes,
                    'confirmed_at' => $p->confirmed_at?->toIso8601String(),
                    'job_reference' => $job['reference'] ?? null,
                    'job_url' => $job['url'] ?? null,
                ];
            })->values();

        $byStatus = $vendor->payments()
            ->selectRaw('confirmation_status, count(*) as total')
            ->groupBy('confirmation_status')
            ->pluck('total', 'confirmation_status');

        return Inertia::render('admin/dashboards/vendor-payments', [
            'totals' => VendorJobs::totals($rows),
            'counts' => [
                'all' => (int) $byStatus->sum(),
                'pending' => (int) ($byStatus['pending'] ?? 0),
                'confirmed' => (int) ($byStatus['confirmed'] ?? 0),
                'disputed' => (int) ($byStatus['disputed'] ?? 0),
            ],
            'payments' => $payments,
            'invoices' => $rows
                ->filter(fn (array $r) => in_array($r['invoice_status'], ['submitted', 'approved'], true))
                ->map(fn (array $r) => [
                    'id' => $r['id'],
                    'url' => $r['url'],
                    'reference' => $r['reference'],
                    'client_name' => $r['client_name'],
                    'service_name' => $r['service_name'],
                    'invoice_status' => $r['invoice_status'],
                    'quoted_amount' => $r['quoted_amount'],
                    'amount_paid' => $r['amount_paid'],
                    'outstanding' => $r['outstanding'],
                ])->values(),
            // Masked on purpose — enough to recognise the account, never the full number.
            'payout' => $vendor->has_bank_details ? [
                'bank_name' => $vendor->bank_name,
                'account_name' => $vendor->account_name,
                'account_last4' => substr((string) $vendor->account_number, -4),
            ] : null,
        ]);
    }
}
